import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  findLatestInvite,
  findLatestRequest,
  markInviteAccepted,
  normalizeEmail,
  INVITE_CANCELLED_REASON,
  NOT_AUTHORIZED_REASON,
  REQUEST_DENIED_REASON,
} from '../../shared/accessControl.ts';

// Primeiro acesso: registra a solicitação de cadastro e aplica o perfil do convite.
// Sem aprovação do administrador, o usuário entra com acesso pendente (bloqueado no app).
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const fullName = String(body.full_name || '').trim();

    if (!email) {
      return Response.json({ allow: false, reason: 'E-mail não informado.' });
    }

    const invite = await findLatestInvite(base44, email);
    if (!invite) {
      return Response.json({ allow: false, reason: NOT_AUTHORIZED_REASON });
    }

    if (invite.status === 'cancelado') {
      return Response.json({ allow: false, reason: INVITE_CANCELLED_REASON });
    }

    const role = invite.role || 'user';

    // Conta criada diretamente pelo administrador: entra liberada, sem aprovação manual.
    if (invite.created_by_admin) {
      await markInviteAccepted(base44, invite);
      return Response.json({
        allow: true,
        app_user_fields: {
          role,
          access_status: 'ativo',
          ...(invite.cpf ? { cpf: invite.cpf } : {}),
        },
      });
    }

    const existing = await findLatestRequest(base44, email);

    if (existing?.status === 'negado') {
      return Response.json({ allow: false, reason: REQUEST_DENIED_REASON });
    }

    if (existing?.status === 'aprovado') {
      await markInviteAccepted(base44, invite);
      return Response.json({
        allow: true,
        app_user_fields: {
          role: existing.requested_role || role,
          access_status: 'ativo',
        },
      });
    }

    if (!existing) {
      await base44.asServiceRole.entities.AccessRequest.create({
        email,
        full_name: fullName || invite.full_name || '',
        requested_role: role,
        status: 'pendente',
        requested_at: new Date().toISOString(),
        invite_id: invite.id,
      });
    }

    await markInviteAccepted(base44, invite);

    return Response.json({
      allow: true,
      app_user_fields: {
        role: existing?.requested_role || role,
        access_status: 'pendente',
      },
    });
  } catch (error) {
    return Response.json({
      allow: false,
      reason: `Não foi possível concluir seu cadastro agora. Tente novamente em instantes. (${error.message})`,
    });
  }
}
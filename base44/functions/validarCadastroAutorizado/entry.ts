import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  findLatestInvite,
  normalizeEmail,
  INVITE_CANCELLED_REASON,
  NOT_AUTHORIZED_REASON,
} from '../../shared/accessControl.ts';

// Antes de criar a conta: só aceita cadastro de e-mail que consta na lista de convites.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const fullName = String(body.full_name || '').trim();

    if (!email) {
      return Response.json({ allow: false, reason: 'Informe um e-mail válido para criar seu acesso.' });
    }

    const invite = await findLatestInvite(base44, email);
    if (!invite) {
      return Response.json({ allow: false, reason: NOT_AUTHORIZED_REASON });
    }

    if (invite.status === 'cancelado') {
      return Response.json({ allow: false, reason: INVITE_CANCELLED_REASON });
    }

    if (fullName && !invite.full_name) {
      await base44.asServiceRole.entities.AccessInvite.update(invite.id, { full_name: fullName });
    }

    // Conta criada pelo administrador entra liberada; convite comum entra pendente de aprovação.
    const released = !!invite.created_by_admin;

    return Response.json({
      allow: true,
      role: invite.role || 'user',
      created_by_admin: released,
      cpf: invite.cpf || '',
      access_status: released ? 'ativo' : 'pendente',
    });
  } catch (error) {
    return Response.json({
      allow: false,
      reason: `Não foi possível validar seu cadastro agora. Tente novamente em instantes. (${error.message})`,
    });
  }
}
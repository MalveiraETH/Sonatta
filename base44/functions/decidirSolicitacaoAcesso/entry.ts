import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Aprova ou nega uma solicitação de cadastro (somente administrador).
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const me = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!me) return Response.json({ error: 'Não autenticado' }, { status: 401 });
    if (me.role !== 'admin') {
      return Response.json({ error: 'Apenas administradores podem decidir acessos.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const requestId = String(body.request_id || '');
    const decision = body.decision === 'negar' ? 'negar' : 'aprovar';
    if (!requestId) return Response.json({ error: 'Solicitação não informada.' }, { status: 400 });

    const request = await base44.asServiceRole.entities.AccessRequest.get(requestId).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!request) return Response.json({ error: 'Solicitação não encontrada.' }, { status: 404 });

    const email = String(request.email || '').trim().toLowerCase();
    const users = await base44.asServiceRole.entities.User.list();
    const user = (Array.isArray(users) ? users : users?.items || []).find(
      (item) => String(item.email || '').trim().toLowerCase() === email
    );

    const now = new Date().toISOString();
    const decidedByName = me.full_name || me.email;

    if (decision === 'aprovar') {
      const role = String(body.role || request.requested_role || 'user');

      await base44.asServiceRole.entities.AccessRequest.update(requestId, {
        status: 'aprovado',
        requested_role: role,
        decided_at: now,
        decided_by_name: decidedByName,
      });

      if (user) {
        await base44.asServiceRole.entities.User.update(user.id, { access_status: 'ativo', role });
      }

      const invites = await base44.asServiceRole.entities.AccessInvite.filter({ email });
      const invite = (Array.isArray(invites) ? invites : invites?.items || [])[0];
      if (invite && invite.status !== 'aceito') {
        await base44.asServiceRole.entities.AccessInvite.update(invite.id, {
          status: 'aceito',
          accepted_at: now,
        });
      }

      return Response.json({ success: true, status: 'aprovado', account_found: !!user });
    }

    await base44.asServiceRole.entities.AccessRequest.update(requestId, {
      status: 'negado',
      decided_at: now,
      decided_by_name: decidedByName,
      notes: String(body.notes || ''),
    });

    if (user) {
      await base44.asServiceRole.entities.User.update(user.id, { access_status: 'inativo' });
    }

    return Response.json({ success: true, status: 'negado', account_found: !!user });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
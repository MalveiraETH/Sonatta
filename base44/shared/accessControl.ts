// Regras compartilhadas de acesso: convite que autoriza o cadastro e solicitação de aprovação.

export const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

const asList = (result) => (Array.isArray(result) ? result : result?.items || []);

const latest = (list) =>
  list.sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime())[0] ||
  null;

export async function findLatestInvite(base44, email) {
  const result = await base44.asServiceRole.entities.AccessInvite.filter({ email });
  return latest(asList(result));
}

export async function findLatestRequest(base44, email) {
  const result = await base44.asServiceRole.entities.AccessRequest.filter({ email });
  return latest(asList(result));
}

export async function markInviteAccepted(base44, invite) {
  if (invite?.status === 'pendente') {
    await base44.asServiceRole.entities.AccessInvite.update(invite.id, {
      status: 'aceito',
      accepted_at: new Date().toISOString(),
    });
  }
}

export const NOT_AUTHORIZED_REASON =
  'Este e-mail não está autorizado. Peça ao administrador da Sonatta para incluir seu e-mail na lista de convites e tente novamente.';

export const INVITE_CANCELLED_REASON =
  'Seu convite de acesso foi cancelado. Fale com o administrador da Sonatta.';

export const REQUEST_DENIED_REASON =
  'Sua solicitação de acesso foi negada. Fale com o administrador da Sonatta.';
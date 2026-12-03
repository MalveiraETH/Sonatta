import React from 'react';
import moment from 'moment';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, Loader2, ShieldCheck, UserCheck, UserX } from 'lucide-react';

const roleLabels = {
  admin: 'Administrador',
  fonoaudiologo: 'Fonoaudiólogo(a)',
  comercial: 'Consultor Comercial',
  recepcao: 'Recepção',
  user: 'Usuário',
};

const roleColors = {
  admin: 'bg-purple-100 text-purple-700',
  fonoaudiologo: 'bg-blue-100 text-blue-700',
  comercial: 'bg-emerald-100 text-emerald-700',
  recepcao: 'bg-amber-100 text-amber-700',
  user: 'bg-slate-100 text-slate-700',
};

export default function AccessRequestsCard({ requests, onApprove, onDeny, processingId }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-5 w-5 text-[#6B3FA0]" />
          Cadastros aguardando aprovação
          {requests.length > 0 && (
            <span className="ml-1 inline-flex items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
              {requests.length}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">
            Nenhum cadastro aguardando aprovação. Quando alguém com e-mail convidado criar o próprio
            login, a solicitação aparece aqui.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => (
              <div
                key={request.id}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {request.full_name || request.email}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{request.email}</p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${
                      roleColors[request.requested_role] || roleColors.user
                    }`}
                  >
                    {roleLabels[request.requested_role] || request.requested_role || 'Usuário'}
                  </span>
                </div>

                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Solicitado em{' '}
                  {request.requested_at
                    ? moment(request.requested_at).format('DD/MM/YYYY HH:mm')
                    : '-'}
                </p>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => onApprove(request)}
                    disabled={processingId === request.id}
                    className="flex-1 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {processingId === request.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5" />
                    )}
                    Aprovar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onDeny(request)}
                    disabled={processingId === request.id}
                    className="flex-1 gap-1.5 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Negar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
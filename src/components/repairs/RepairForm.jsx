import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, Wrench } from 'lucide-react';
import CurrencyInput from '@/components/ui/CurrencyInput';

const SUPPLIERS = ['Phonak', 'Widex', 'Oticon', 'Signia', 'Starkey', 'ReSound', 'Unitron', 'Outro'];

export default function RepairForm({ open, onClose, repair, onSaved, preselectedClient }) {
  const [clientResults, setClientResults] = useState([]);
  const [searchingClients, setSearchingClients] = useState(false);
  const [professionals, setProfessionals] = useState([]);
  const [serializedProducts, setSerializedProducts] = useState([]);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [snSearch, setSnSearch] = useState('');
  const [snFocusedIndex, setSnFocusedIndex] = useState(null);
  const [snErrorIndex, setSnErrorIndex] = useState(null);
  const [productResults, setProductResults] = useState([]);
  const [searchingProducts, setSearchingProducts] = useState(false);

  const snTerm = snFocusedIndex !== null ? (form.products?.[snFocusedIndex]?.serial_number || '') : '';

  // Busca de aparelhos direto no servidor, para alcançar todo o estoque
  useEffect(() => {
    const term = snTerm.trim();
    if (term.length < 2) {
      setProductResults([]);
      setSearchingProducts(false);
      return;
    }
    let active = true;
    setSearchingProducts(true);
    const timer = setTimeout(async () => {
      try {
        const res = await base44.entities.Product.filter({
          stock_type: 'serializado',
          $or: [
            { serial_number: { $regex: term, $options: 'i' } },
            { name: { $regex: term, $options: 'i' } },
            { model: { $regex: term, $options: 'i' } },
            { brand: { $regex: term, $options: 'i' } },
          ],
        }, { limit: 20 });
        if (active) setProductResults(res.items || res);
      } finally {
        if (active) setSearchingProducts(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [snTerm]);

  useEffect(() => {
    base44.entities.Professional.list('-full_name', 50).then(setProfessionals);
    base44.entities.Product.filter({ stock_type: 'serializado' }, '-created_date', 500).then(setSerializedProducts);
  }, []);

  // Busca de clientes direto no servidor, para alcançar todos os cadastros
  useEffect(() => {
    const term = clientSearch.trim();
    if (term.length < 2) {
      setClientResults([]);
      setSearchingClients(false);
      return;
    }
    let active = true;
    setSearchingClients(true);
    const timer = setTimeout(async () => {
      try {
        const res = await base44.entities.Client.filter({
          $or: [
            { full_name: { $regex: term, $options: 'i' } },
            { cpf: { $regex: term } },
            { phone: { $regex: term } },
          ],
        }, { limit: 20 });
        if (active) setClientResults(res.items || res);
      } finally {
        if (active) setSearchingClients(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [clientSearch]);

  useEffect(() => {
    if (repair) {
      setForm({
        ...repair,
        products: repair.products && repair.products.length > 0
          ? repair.products.map(p => ({ ...p }))
          : [{ product_id: '', serial_number: repair.serial_number || '', device_name: repair.device_name || '' }],
      });
      setSnSearch(repair.serial_number || '');
    } else {
      setForm({
        date_opened: new Date().toISOString().split('T')[0],
        status: 'aberto',
        warranty_repair: false,
        repair_cost: 0,
        products: [{ product_id: '', serial_number: '', device_name: '' }],
        ...(preselectedClient ? {
          client_id: preselectedClient.id,
          client_name: preselectedClient.full_name,
          client_phone: preselectedClient.phone,
        } : {}),
      });
      setSnSearch('');
    }
    setSnErrorIndex(null);
    setClientSearch('');
    const clientId = repair?.client_id || preselectedClient?.id;
    if (clientId) loadClientProducts(clientId);
  }, [repair, open, preselectedClient]);

  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  // Carrega aparelhos serializados associados ao cliente (associação manual ou venda)
  // e os mescla à lista geral, garantindo que apareçam na busca e passem na validação.
  const loadClientProducts = async (clientId) => {
    if (!clientId) return;
    try {
      const clientProducts = await base44.entities.Product.filter(
        { stock_type: 'serializado', client_id: clientId },
        '-created_date',
        500
      );
      setSerializedProducts(prev => {
        const ids = new Set(prev.map(p => p.id));
        return [...prev, ...clientProducts.filter(p => !ids.has(p.id))];
      });
    } catch (e) {
      console.warn('Erro ao carregar aparelhos do cliente:', e);
    }
  };

  const handleProductSelect = (index, product) => {
    setForm(prev => {
      const products = [...(prev.products || [])];
      products[index] = {
        product_id: product.id,
        serial_number: product.serial_number || '',
        device_name: [product.brand, product.model, product.name].filter(Boolean).join(' '),
      };
      return { ...prev, products };
    });
    setSnSearch('');
    setSnFocusedIndex(null);
  };

  const addProduct = () => {
    setForm(prev => ({
      ...prev,
      products: [...(prev.products || []), { product_id: '', serial_number: '', device_name: '' }],
    }));
  };

  const removeProduct = (index) => {
    setForm(prev => {
      const products = (prev.products || []).filter((_, i) => i !== index);
      return { ...prev, products: products.length > 0 ? products : [{ product_id: '', serial_number: '', device_name: '' }] };
    });
  };

  const updateProductField = (index, field, value) => {
    setForm(prev => {
      const products = [...(prev.products || [])];
      products[index] = { ...products[index], [field]: value, product_id: field === 'serial_number' ? '' : products[index]?.product_id };
      return { ...prev, products };
    });
    if (field === 'serial_number') setSnErrorIndex(null);
  };

  const filteredProductsFor = (index) => {
    const search = (form.products?.[index]?.serial_number || '').toLowerCase();
    if (!search) return [];
    return serializedProducts.filter(p =>
      p.serial_number?.toLowerCase().includes(search) ||
      p.name?.toLowerCase().includes(search) ||
      p.model?.toLowerCase().includes(search) ||
      p.brand?.toLowerCase().includes(search)
    );
  };

  // Junta os aparelhos do cliente já carregados com os resultados da busca no servidor
  const productOptionsFor = (index) => {
    const local = filteredProductsFor(index);
    const ids = new Set(local.map(p => p.id));
    return [...local, ...productResults.filter(p => !ids.has(p.id))].slice(0, 8);
  };

  // Procura o aparelho pelo SN na lista carregada e, se não achar, no servidor
  const findProductBySerial = async (serial) => {
    const norm = serial.trim().toLowerCase();
    const local = serializedProducts.find(p => p.serial_number?.trim().toLowerCase() === norm);
    if (local) return local;
    const res = await base44.entities.Product.filter({
      stock_type: 'serializado',
      serial_number: { $regex: serial.trim(), $options: 'i' },
    }, { limit: 20 });
    const items = res.items || res;
    return items.find(p => p.serial_number?.trim().toLowerCase() === norm) || null;
  };

  const handleClientSelect = (clientId) => {
    const client = clientResults.find(c => c.id === clientId);
    if (client) {
      set('client_id', client.id);
      set('client_name', client.full_name);
      set('client_phone', client.phone);
      loadClientProducts(client.id);
    }
  };

  const handleProfessionalSelect = (profId) => {
    const prof = professionals.find(p => p.id === profId);
    if (prof) {
      set('professional_id', prof.id);
      set('professional_name', prof.full_name);
    }
  };

  const handleSubmit = async () => {
    if (!form.client_id || !form.supplier_name || !form.description_problem || !form.date_opened) {
      alert('Preencha todos os campos obrigatórios.');
      return;
    }

    const products = (form.products || []).filter(p => p.serial_number?.trim() || p.device_name?.trim());
    if (products.length === 0) {
      alert('Adicione ao menos um aparelho.');
      return;
    }

    // Validar SNs no estoque e completar os dados do aparelho
    setLoading(true);
    const resolvedProducts = [];
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      if (p.serial_number) {
        const found = await findProductBySerial(p.serial_number);
        if (!found) {
          setSnErrorIndex(i);
          setLoading(false);
          alert(`Produto com SN "${p.serial_number}" não encontrado no estoque.`);
          return;
        }
        resolvedProducts.push({
          ...p,
          product_id: p.product_id || found.id,
          serial_number: found.serial_number || p.serial_number,
          device_name: p.device_name || [found.brand, found.model, found.name].filter(Boolean).join(' '),
        });
      } else {
        resolvedProducts.push(p);
      }
    }

    const payload = {
      ...form,
      products: resolvedProducts,
      // Mantém campos legados (principal) para compatibilidade com listas/timeline
      serial_number: resolvedProducts[0].serial_number,
      device_name: resolvedProducts[0].device_name,
    };

    if (repair?.id) {
      await base44.entities.DeviceRepair.update(repair.id, payload);
    } else {
      await base44.entities.DeviceRepair.create(payload);
    }
    setLoading(false);
    onSaved();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{repair ? 'Editar Ordem de Serviço' : 'Nova Ordem de Serviço'}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Cliente */}
          <div className="md:col-span-2 space-y-1">
            <Label>Cliente *</Label>
            <Input
              placeholder="Buscar cliente..."
              value={clientSearch !== '' ? clientSearch : (form.client_name || '')}
              onChange={e => { setClientSearch(e.target.value); set('client_id', ''); set('client_name', ''); }}
            />
            {clientSearch.trim().length >= 2 && !form.client_id && (
              <div className="border rounded-md max-h-40 overflow-y-auto bg-white shadow-md z-10">
                {searchingClients && <div className="px-3 py-2 text-sm text-slate-400">Buscando...</div>}
                {clientResults.slice(0, 8).map(c => (
                  <div
                    key={c.id}
                    className="px-3 py-2 hover:bg-slate-50 cursor-pointer text-sm"
                    onClick={() => { handleClientSelect(c.id); setClientSearch(''); }}
                  >
                    {c.full_name} — {c.phone}
                  </div>
                ))}
                {!searchingClients && clientResults.length === 0 && <div className="px-3 py-2 text-sm text-slate-400">Nenhum cliente encontrado</div>}
              </div>
            )}
          </div>

          {/* Aparelhos (múltiplos) */}
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <Label>Aparelhos *</Label>
              <Button type="button" variant="outline" size="sm" onClick={addProduct} className="gap-1">
                <Plus className="w-3 h-3" /> Adicionar Aparelho
              </Button>
            </div>
            {(form.products || []).map((prod, index) => (
              <div key={index} className="relative border rounded-lg p-3 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Aparelho {index + 1}</span>
                  {(form.products || []).length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="w-7 h-7" onClick={() => removeProduct(index)}>
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="space-y-1 relative">
                    <Label className="text-xs">Número de Série</Label>
                    <Input
                      value={prod.serial_number || ''}
                      onChange={e => updateProductField(index, 'serial_number', e.target.value)}
                      onFocus={() => setSnFocusedIndex(index)}
                      onBlur={() => setTimeout(() => setSnFocusedIndex(null), 200)}
                      placeholder="Buscar por SN, modelo..."
                      autoComplete="off"
                      className={snErrorIndex === index ? 'border-red-500' : ''}
                    />
                    {snFocusedIndex === index && prod.serial_number && (searchingProducts || productOptionsFor(index).length > 0) && (
                      <div className="absolute left-0 right-0 top-full mt-1 border rounded-md max-h-40 overflow-y-auto bg-white shadow-lg z-50">
                        {searchingProducts && <div className="px-3 py-2 text-sm text-slate-400">Buscando...</div>}
                        {productOptionsFor(index).map(p => (
                          <div
                            key={p.id}
                            className="px-3 py-2 hover:bg-purple-50 cursor-pointer text-sm border-b last:border-0"
                            onMouseDown={() => handleProductSelect(index, p)}
                          >
                            <span className="font-medium text-slate-800">{p.serial_number}</span>
                            <span className="text-slate-500 ml-2">{[p.brand, p.model, p.name].filter(Boolean).join(' ')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Nome do Aparelho</Label>
                    <Input
                      value={prod.device_name || ''}
                      onChange={e => updateProductField(index, 'device_name', e.target.value)}
                      placeholder="Preenchido automaticamente ou edite"
                    />
                  </div>
                </div>
                {snErrorIndex === index && <p className="text-red-500 text-xs">Produto não encontrado no estoque</p>}
              </div>
            ))}
          </div>

          {/* OS e Nota */}
          <div className="space-y-1">
            <Label>Nº da Ordem de Serviço</Label>
            <Input value={form.service_order_number || ''} onChange={e => set('service_order_number', e.target.value)} placeholder="OS-001" />
          </div>
          <div className="space-y-1">
            <Label>Nº Nota de Saída</Label>
            <Input value={form.outbound_note_number || ''} onChange={e => set('outbound_note_number', e.target.value)} placeholder="NF-e de saída" />
          </div>

          {/* Fornecedor */}
          <div className="space-y-1">
            <Label>Fornecedor *</Label>
            <Select value={form.supplier_name || ''} onValueChange={v => set('supplier_name', v)}>
              <SelectTrigger><SelectValue placeholder="Selecionar fornecedor" /></SelectTrigger>
              <SelectContent>
                {SUPPLIERS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Profissional */}
          <div className="space-y-1">
            <Label>Profissional Responsável</Label>
            <Select value={form.professional_id || ''} onValueChange={handleProfessionalSelect}>
              <SelectTrigger><SelectValue placeholder="Selecionar profissional" /></SelectTrigger>
              <SelectContent>
                {professionals.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Rastreamento */}
          <div className="space-y-1">
            <Label>Código de Rastreamento Correios</Label>
            <Input value={form.shipping_tracking_code || ''} onChange={e => set('shipping_tracking_code', e.target.value)} placeholder="AA123456789BR" />
          </div>

          {/* Status */}
          <div className="space-y-1">
            <Label>Status</Label>
            <Select value={form.status || 'aberto'} onValueChange={v => set('status', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="aberto">Aberto</SelectItem>
                <SelectItem value="enviado_ao_fornecedor">Enviado ao Fornecedor</SelectItem>
                <SelectItem value="em_reparo">Em Reparo</SelectItem>
                <SelectItem value="reparado">Reparado</SelectItem>
                <SelectItem value="aguardando_retirada">Aguardando Retirada</SelectItem>
                <SelectItem value="devolvido_ao_cliente">Devolvido ao Cliente</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Datas */}
          <div className="space-y-1">
            <Label>Data de Abertura *</Label>
            <Input type="date" value={form.date_opened || ''} onChange={e => set('date_opened', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Data de Envio ao Fornecedor</Label>
            <Input type="date" value={form.date_sent_to_supplier || ''} onChange={e => set('date_sent_to_supplier', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Data de Recebimento pelo Fornecedor</Label>
            <Input type="date" value={form.date_received_by_supplier || ''} onChange={e => set('date_received_by_supplier', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Data de Retorno do Fornecedor</Label>
            <Input type="date" value={form.date_returned_from_supplier || ''} onChange={e => set('date_returned_from_supplier', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Data de Devolução ao Cliente</Label>
            <Input type="date" value={form.date_returned_to_client || ''} onChange={e => set('date_returned_to_client', e.target.value)} />
          </div>

          {/* Custo e Garantia */}
          <div className="space-y-1">
            <Label>Custo do Reparo (R$)</Label>
            <CurrencyInput value={form.repair_cost || 0} onChange={val => set('repair_cost', val)} />
          </div>

          <div className="flex items-center gap-3 md:col-span-2">
            <Switch checked={form.warranty_repair || false} onCheckedChange={v => set('warranty_repair', v)} />
            <Label>Reparo em garantia</Label>
          </div>

          {/* Descrições */}
          <div className="md:col-span-2 space-y-1">
            <Label>Descrição do Problema *</Label>
            <Textarea value={form.description_problem || ''} onChange={e => set('description_problem', e.target.value)} rows={3} placeholder="Descreva o problema relatado pelo cliente..." />
          </div>
          <div className="md:col-span-2 space-y-1">
            <Label>Descrição do Reparo</Label>
            <Textarea value={form.description_repair || ''} onChange={e => set('description_repair', e.target.value)} rows={3} placeholder="Descreva o reparo realizado (preencher ao receber do fornecedor)..." />
          </div>
          <div className="md:col-span-2 space-y-1">
            <Label>Observações</Label>
            <Textarea value={form.notes || ''} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Observações adicionais..." />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading} className="bg-[#6B3FA0] hover:bg-[#5a3490] text-white">
            {loading ? 'Salvando...' : repair ? 'Salvar Alterações' : 'Criar OS'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
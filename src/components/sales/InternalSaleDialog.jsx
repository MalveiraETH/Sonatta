import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, Plus, Trash2, Loader2, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { formatLocalDate } from '@/components/utils/dateHelpers';

const REASONS = [
  'Consumo interno',
  'Uso em manutenção',
  'Uso em teste',
  'Cortesia',
  'Perda / avaria',
];

const formatCurrency = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function InternalSaleDialog({ open, onOpenChange, onSuccess }) {
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setItems([]);
    setNotes('');
    setReason(REASONS[0]);
    loadData();
  }, [open]);

  const loadData = async () => {
    const [productsPage, historyPage] = await Promise.all([
      base44.entities.Product.filter(
        { stock_type: 'nao_serializado' },
        { sort: 'name', limit: 500 }
      ),
      base44.entities.InternalSale.list('-created_date', 5),
    ]);
    setProducts(productsPage.items || []);
    setHistory(historyPage.items || []);
  };

  const addItem = (product) => {
    if (items.some((i) => i.product_id === product.id)) return;
    setItems([
      ...items,
      {
        product_id: product.id,
        product_name: product.name,
        quantity: 1,
        unit_cost: Number(product.cost_price) || 0,
        available: Number(product.quantity) || 0,
      },
    ]);
  };

  const changeQuantity = (productId, value) => {
    const quantity = Math.max(1, Math.floor(Number(value) || 1));
    setItems(items.map((i) => (i.product_id === productId ? { ...i, quantity } : i)));
  };

  const removeItem = (productId) => {
    setItems(items.filter((i) => i.product_id !== productId));
  };

  const total = items.reduce((sum, i) => sum + i.unit_cost * i.quantity, 0);

  const availableProducts = products.filter((p) => {
    if ((p.quantity || 0) <= 0) return false;
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(term) ||
      p.reference?.toLowerCase().includes(term) ||
      p.brand?.toLowerCase().includes(term)
    );
  });

  const handleSubmit = async () => {
    if (items.length === 0) {
      toast.error('Selecione ao menos um produto');
      return;
    }
    setSaving(true);
    try {
      const response = await base44.functions.invoke('registrarVendaInterna', {
        items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
        reason,
        notes,
        sale_date: format(new Date(), 'yyyy-MM-dd'),
      });
      toast.success(`Venda interna ${response.data.sale_number} registrada`);
      setItems([]);
      setNotes('');
      await loadData();
      if (onSuccess) onSuccess();
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Erro ao registrar venda interna');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <ShoppingBag className="h-5 w-5 text-[#6B3FA0]" />
            Venda Interna
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Buscar produto (Produto B)</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nome, referência ou marca..."
                className="pl-9"
              />
            </div>
            <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {availableProducts.length === 0 ? (
                <p className="p-4 text-sm text-slate-500 text-center">
                  Nenhum produto com estoque disponível
                </p>
              ) : (
                availableProducts.map((product) => (
                  <div key={product.id} className="flex items-center gap-3 p-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{product.name}</p>
                      <p className="text-xs text-slate-500">
                        {product.reference ? `Ref: ${product.reference} · ` : ''}
                        Estoque: {product.quantity || 0} · Custo: {formatCurrency(product.cost_price)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addItem(product)}
                      disabled={items.some((i) => i.product_id === product.id)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          {items.length > 0 && (
            <div className="space-y-2">
              <Label>Itens da venda interna</Label>
              {items.map((item) => (
                <div key={item.product_id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{item.product_name}</p>
                    <p className="text-xs text-slate-500">Disponível: {item.available}</p>
                  </div>
                  <Input
                    type="number"
                    min="1"
                    max={item.available}
                    value={item.quantity}
                    onChange={(e) => changeQuantity(item.product_id, e.target.value)}
                    className="w-20"
                  />
                  <span className="text-sm font-semibold text-slate-700 w-24 text-right">
                    {formatCurrency(item.unit_cost * item.quantity)}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => removeItem(item.product_id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Motivo</Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REASONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Custo total</Label>
              <div className="h-9 flex items-center px-3 rounded-md bg-slate-100 font-semibold text-slate-800">
                {formatCurrency(total)}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Onde/como o produto foi consumido"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={saving || items.length === 0}
              className="bg-[#6B3FA0] hover:bg-[#834CB8]"
            >
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Registrar venda interna
            </Button>
          </div>

          {history.length > 0 && (
            <div className="pt-2 border-t">
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Últimas vendas internas</p>
              <div className="space-y-1">
                {history.map((sale) => (
                  <div key={sale.id} className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {sale.sale_number} · {formatLocalDate(sale.sale_date)} · {sale.items?.length || 0} item(ns)
                    </span>
                    <span className="font-semibold">{formatCurrency(sale.total_cost)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import SerializedProductForm from '@/components/inventory/SerializedProductForm';
import StockByNameCard from '@/components/inventory/StockByNameCard';
import NonSerializedProductForm from '@/components/inventory/NonSerializedProductForm';
import TrialProductForm from '@/components/inventory/TrialProductForm';
import ServicesTab from '@/components/inventory/ServicesTab';
import AssistedRegistrationTab from '@/components/inventory/AssistedRegistrationTab';
import DiscardsTab from '@/components/inventory/DiscardsTab';
import DiscardProductDialog from '@/components/inventory/DiscardProductDialog';
import AssociateProductDialog from '@/components/inventory/AssociateProductDialog';
import SubstituteProductDialog from '@/components/inventory/SubstituteProductDialog';
import { 
  Search, 
  Filter, 
  MoreVertical, 
  Edit,
  UserPlus,
  Trash2, 
  Plus, 
  X, 
  Package, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown,
  DollarSign,
  Ear,
  Box,
  ArrowUpCircle,
  ArrowDownCircle,
  Edit3,
  Wrench,
  PackageX,
  ArrowLeftRight
} from 'lucide-react';
import { useTabs } from '@/lib/TabsContext';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatLocalDate } from '@/components/utils/dateHelpers';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip
} from 'recharts';

export default function Inventory() {
  const { openTab } = useTabs() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [tests, setTests] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [filteredMovements, setFilteredMovements] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [trialSearch, setTrialSearch] = useState('');
  const [movementSearch, setMovementSearch] = useState('');
  const [serializedFormOpen, setSerializedFormOpen] = useState(false);
  const [nonSerializedFormOpen, setNonSerializedFormOpen] = useState(false);
  const [trialFormOpen, setTrialFormOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustmentData, setAdjustmentData] = useState({ type: 'entrada', quantity: '', reason: '', notes: '' });
  const [currentUser, setCurrentUser] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [substituteOpen, setSubstituteOpen] = useState(false);
  const [associateOpen, setAssociateOpen] = useState(false);

  // Toque no menu de ações (mobile): no toque, o clique pode "atravessar" o botão e chegar no
  // card, abrindo o detalhe do produto. Guardamos o instante do toque no menu e ignoramos
  // o clique de navegação que venha logo em seguida.
  const actionTapRef = useRef(0);
  const markActionTap = () => { actionTapRef.current = Date.now(); };
  const handleRowClick = (product, tab = 'serialized') => {
    const elapsed = Date.now() - actionTapRef.current;
    actionTapRef.current = 0;
    if (elapsed < 700) return;
    openProductDetail(product, tab);
  };

  useEffect(() => {
    loadData();
  }, []);

  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    // Restaurar estado ao voltar de ProductDetail
    if (location.state?.fromProductDetail) {
      if (location.state.activeTab) setActiveTab(location.state.activeTab);
      if (location.state.searchTerm) setSearchTerm(location.state.searchTerm);
      if (location.state.categoryFilter) setCategoryFilter(location.state.categoryFilter);
      if (location.state.statusFilter) setStatusFilter(location.state.statusFilter);
      return;
    }
    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, []);

  useEffect(() => {
    filterProducts();
  }, [products, searchTerm, categoryFilter, statusFilter]);

  useEffect(() => {
    filterMovements();
  }, [movements, typeFilter, movementSearch]);

  const loadData = async () => {
    try {
      const [productsData, movementsData, testsData, user] = await Promise.all([
        base44.entities.Product.list('-created_date'),
        base44.entities.StockMovement.list('-created_date', 100),
        base44.entities.Test.list('-created_date', 500),
        base44.auth.me()
      ]);
      setProducts(productsData);
      setMovements(movementsData);
      setTests(testsData);
      setCurrentUser(user);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filterProducts = () => {
    let filtered = [...products];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        p.name?.toLowerCase().includes(term) ||
        p.brand?.toLowerCase().includes(term) ||
        p.model?.toLowerCase().includes(term) ||
        p.serial_number?.toLowerCase().includes(term)
      );
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(p => p.category === categoryFilter);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status === statusFilter);
    }

    setFilteredProducts(filtered);
  };

  const filterMovements = () => {
    let filtered = [...movements];

    if (typeFilter !== 'all') {
      filtered = filtered.filter(m => m.type === typeFilter);
    }

    if (movementSearch.trim()) {
      const term = movementSearch.toLowerCase();
      filtered = filtered.filter(m =>
        m.product_name?.toLowerCase().includes(term) ||
        m.reason?.toLowerCase().includes(term) ||
        m.created_by?.toLowerCase().includes(term)
      );
    }

    setFilteredMovements(filtered);
  };

  const handleEdit = (product) => {
    setSelectedProduct(product);
    if (product.stock_type === 'serializado') {
      setSerializedFormOpen(true);
    } else {
      setNonSerializedFormOpen(true);
    }
  };

  const handleDelete = async () => {
    try {
      await base44.entities.Product.delete(selectedProduct.id);
      toast.success('Produto excluído');
      setDeleteOpen(false);
      loadData();
    } catch (error) {
      toast.error('Erro ao excluir produto');
    }
  };

  const handleAdjustment = async () => {
    if (!adjustmentData.quantity || Number(adjustmentData.quantity) <= 0) {
      toast.error('Informe uma quantidade válida');
      return;
    }

    if (!adjustmentData.reason) {
      toast.error('Informe o motivo');
      return;
    }

    try {
      const quantity = Number(adjustmentData.quantity);
      let newQuantity = selectedProduct.quantity;

      if (adjustmentData.type === 'entrada') {
        newQuantity += quantity;
      } else if (adjustmentData.type === 'saida') {
        newQuantity -= quantity;
        if (newQuantity < 0) {
          toast.error('Quantidade insuficiente em estoque');
          return;
        }
      } else if (adjustmentData.type === 'ajuste') {
        newQuantity = quantity;
      }

      await base44.entities.Product.update(selectedProduct.id, { quantity: newQuantity });

      await base44.entities.StockMovement.create({
        product_id: selectedProduct.id,
        product_name: selectedProduct.name,
        type: adjustmentData.type,
        quantity: quantity,
        reason: adjustmentData.reason + (adjustmentData.notes ? ` - ${adjustmentData.notes}` : '')
      });

      toast.success('Estoque atualizado');
      setAdjustOpen(false);
      setAdjustmentData({ type: 'entrada', quantity: '', reason: '', notes: '' });
      loadData();
    } catch (error) {
      toast.error('Erro ao ajustar estoque');
    }
  };

  const openProductDetail = (product, tab = 'serialized') => {
    if (openTab) {
      openTab('ProductDetail', product.name, { id: product.id });
    } else {
      navigate(`${createPageUrl('ProductDetail')}?id=${product.id}`, {
        state: { fromInventory: true, activeTab: tab, searchTerm, categoryFilter, statusFilter }
      });
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  const categoryLabels = {
    aparelho_auditivo: 'Aparelho',
    carregador: 'Carregador',
    desumidificador: 'Desumidificador',
    microfone: 'Microfone',
    bateria: 'Bateria',
    receptor: 'Receptor',
    gaveta: 'Gaveta',
    cerustop: 'Cerustop',
    gancho: 'Gancho',
    tubo_molde: 'Tubo Molde',
    oliva: 'Oliva',
    molde: 'Molde',
    outros: 'Outros'
  };

  const serializedProducts = products.filter(p => p.stock_type === 'serializado');
  const nonSerializedProducts = products.filter(p => p.stock_type === 'nao_serializado');

  // Produtos em trial: marcados como is_trial OU serializados referenciados em testes ativos (não finalizados)
  const activeTestStatuses = ['em_teste', 'teste_estendido', 'teste_agendado', 'teste_pendente'];
  const trialProductMap = {}; // product_id -> { test, device }
  tests
    .filter(t => activeTestStatuses.includes(t.status))
    .forEach(test => {
      (test.devices || []).forEach(device => {
        if (device.product_id && !trialProductMap[device.product_id]) {
          trialProductMap[device.product_id] = { test, device };
        }
      });
    });
  const trialProductIds = Object.keys(trialProductMap);
  // Produtos de trial = marcados como is_trial OU referenciados em testes ativos (exclui descartados)
  const trialProducts = serializedProducts.filter(p => p.status !== 'descartado' && (p.is_trial || trialProductIds.includes(p.id)));
  // IDs de todos os produtos de trial (para excluir da aba Produto A)
  const allTrialIds = new Set(trialProducts.map(p => p.id));

  // Busca na aba Trial (aparelho, NS, cliente ou número do teste)
  const filteredTrialProducts = trialProducts.filter(p => {
    if (!trialSearch.trim()) return true;
    const term = trialSearch.toLowerCase();
    const test = trialProductMap[p.id]?.test;
    return (
      p.name?.toLowerCase().includes(term) ||
      p.serial_number?.toLowerCase().includes(term) ||
      test?.client_name?.toLowerCase().includes(term) ||
      test?.test_number?.toLowerCase().includes(term)
    );
  });

  // Apenas produtos disponíveis (não vendidos/reservados/descartados) e não em trial
  const serializedAvailable = serializedProducts.filter(p => p.status === 'disponivel' && !allTrialIds.has(p.id));
  const serializedReserved = serializedProducts.filter(p => p.status === 'reservado');
  const serializedSold = serializedProducts.filter(p => p.status === 'vendido');
  const nonSerializedInStock = nonSerializedProducts.filter(p => (p.quantity || 0) > 0);

  const stats = {
    serializedAvailable: serializedAvailable.length,
    serializedTotal: serializedProducts.length,
    nonSerializedSkus: nonSerializedProducts.length,
    nonSerializedQty: nonSerializedProducts.reduce((sum, p) => sum + (p.quantity || 0), 0),
    lowStock: products.filter(p => 
      (p.stock_type === 'nao_serializado' && (p.quantity || 0) <= (p.min_stock || 5)) ||
      (p.stock_type === 'serializado' && p.status === 'baixo_estoque')
    ).length,
    totalValue: [
      ...serializedAvailable,
      ...nonSerializedProducts
    ].reduce((sum, p) => {
      if (p.stock_type === 'serializado') return sum + (p.cost_price || 0);
      return sum + ((p.quantity || 0) * (p.cost_price || 0));
    }, 0)
  };

  // Distribuição por categoria — apenas itens em estoque
  const categoryDistribution = Object.entries(
    [
      ...serializedAvailable,
      ...nonSerializedProducts.filter(p => (p.quantity || 0) > 0)
    ].reduce((acc, p) => {
      const cat = categoryLabels[p.category] || 'Outros';
      if (!acc[cat]) acc[cat] = { count: 0, qty: 0 };
      acc[cat].count += 1;
      acc[cat].qty += p.stock_type === 'serializado' ? 1 : (p.quantity || 0);
      return acc;
    }, {})
  )
    .map(([name, { count, qty }]) => ({ name, value: qty, count }))
    .sort((a, b) => b.value - a.value);

  const COLORS = ['#6B3FA0', '#A4D233', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6366f1', '#14b8a6'];

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const FiltersContent = ({ activeTab }) => (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label className="text-sm">Categoria</Label>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {Object.entries(categoryLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {activeTab === 'serialized' && (
        <div className="space-y-2">
          <Label className="text-sm">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="disponivel">Disponível</SelectItem>
              <SelectItem value="reservado">Reservado</SelectItem>
              <SelectItem value="vendido">Vendido</SelectItem>
              <SelectItem value="indisponivel">Indisponível</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <Button variant="outline" onClick={clearFilters} className="flex-1">
          Limpar
        </Button>
        <Button onClick={() => setFilterOpen(false)} className="flex-1 bg-[#6B3FA0] hover:bg-[#834CB8]">
          Aplicar
        </Button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6B3FA0]"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Gestão de Estoque</h1>
        <p className="text-sm text-slate-500 mt-1">Controle completo de produtos e movimentações</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className={`w-full grid grid-cols-2 ${currentUser?.role === 'admin' ? 'sm:grid-cols-8' : 'sm:grid-cols-7'} h-auto`}>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="serialized">Produto (A)</TabsTrigger>
          <TabsTrigger value="trial">Trial</TabsTrigger>
          <TabsTrigger value="non-serialized">Produto (B)</TabsTrigger>
          <TabsTrigger value="services">Serviços</TabsTrigger>
          <TabsTrigger value="discards">Baixas</TabsTrigger>
          {currentUser?.role === 'admin' && <TabsTrigger value="assisted">Cadastro IA</TabsTrigger>}
          <TabsTrigger value="movements">Movim.</TabsTrigger>
        </TabsList>

        {/* DASHBOARD */}
        <TabsContent value="dashboard" className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card className="p-4 border-l-4 border-l-[#6B3FA0]">
              <div className="flex items-start justify-between mb-1">
                <p className="text-xs sm:text-sm text-slate-500">Estoque A</p>
                <div className="w-9 h-9 rounded-lg bg-[#6B3FA0]/10 flex items-center justify-center">
                  <Ear className="h-4 w-4 sm:h-5 sm:w-5 text-[#6B3FA0]" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-800">{stats.serializedAvailable}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs text-emerald-600 font-medium">{stats.serializedAvailable} disp.</span>
                {serializedReserved.length > 0 && <span className="text-xs text-amber-600">{serializedReserved.length} reserv.</span>}
                {serializedSold.length > 0 && <span className="text-xs text-slate-400">{serializedSold.length} vend.</span>}
              </div>
            </Card>

            <Card className="p-4 border-l-4 border-l-blue-500">
              <div className="flex items-start justify-between mb-1">
                <p className="text-xs sm:text-sm text-slate-500">Estoque B</p>
                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                  <Box className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-800">{stats.nonSerializedQty}</p>
              <p className="text-xs text-slate-500 mt-1">{stats.nonSerializedSkus} SKUs • {nonSerializedInStock.length} ativos</p>
            </Card>

            <Card className="p-4 border-l-4 border-l-amber-500">
              <div className="flex items-start justify-between mb-1">
                <p className="text-xs sm:text-sm text-slate-500">Alertas</p>
                <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center">
                  <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-amber-600">{stats.lowStock}</p>
              <p className="text-xs text-slate-500 mt-1">baixo estoque</p>
            </Card>

            <Card className="p-4 border-l-4 border-l-emerald-500">
              <div className="flex items-start justify-between mb-1">
                <p className="text-xs sm:text-sm text-slate-500">Valor Estoque</p>
                <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <DollarSign className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                </div>
              </div>
              <p className="text-lg sm:text-2xl font-bold text-emerald-600">{formatCurrency(stats.totalValue)}</p>
              <p className="text-xs text-slate-500 mt-1">custo total</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribuição por Categoria */}
            <Card>
              <div className="p-4 sm:p-6">
                <h3 className="text-lg font-semibold mb-1">Distribuição por Categoria</h3>
                <p className="text-xs text-slate-500 mb-4">Apenas itens em estoque</p>
                {categoryDistribution.length > 0 ? (
                  <>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {categoryDistribution.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            formatter={(value, name, props) => [
                              `${value} unidade${value !== 1 ? 's' : ''} (${props.payload.count} tipo${props.payload.count !== 1 ? 's' : ''})`,
                              name
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Legenda customizada */}
                    <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 max-h-40 overflow-y-auto">
                      {categoryDistribution.map((entry, index) => (
                        <div key={entry.name} className="flex items-center gap-2 text-xs">
                          <div
                            className="w-3 h-3 rounded-sm flex-shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          />
                          <span className="text-slate-700 truncate flex-1">{entry.name}</span>
                          <span className="text-slate-500 font-medium">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-center text-slate-500 py-12">Sem dados</p>
                )}
              </div>
            </Card>

            {/* Alertas de Estoque */}
            <Card>
              <div className="p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">Alertas de Estoque</h3>
                    <p className="text-xs text-slate-500">Itens abaixo do estoque mínimo</p>
                  </div>
                  {stats.lowStock > 0 && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-semibold">
                      {stats.lowStock} {stats.lowStock === 1 ? 'item' : 'itens'}
                    </span>
                  )}
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {(() => {
                    const alertItems = products
                      .filter(p => 
                        (p.stock_type === 'nao_serializado' && (p.quantity || 0) <= (p.min_stock || 5)) ||
                        (p.stock_type === 'serializado' && p.status === 'baixo_estoque')
                      )
                      .sort((a, b) => (a.quantity || 0) - (b.quantity || 0));

                    if (alertItems.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-10 text-center">
                          <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mb-2">
                            <Package className="h-6 w-6 text-emerald-500" />
                          </div>
                          <p className="text-sm text-slate-500">Tudo em ordem!</p>
                          <p className="text-xs text-slate-400">Nenhum alerta de estoque</p>
                        </div>
                      );
                    }

                    return alertItems.map(product => {
                      const isZero = product.stock_type === 'nao_serializado' && (product.quantity || 0) === 0;
                      return (
                        <div
                          key={product.id}
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            isZero
                              ? 'bg-red-50 border-red-200'
                              : 'bg-amber-50 border-amber-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isZero ? 'bg-red-500' : 'bg-amber-500'}`} />
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{product.name}</p>
                              <p className="text-xs text-slate-500">
                                {product.stock_type === 'serializado' ? `NS: ${product.serial_number}` : `Qtd: ${product.quantity || 0} / mín: ${product.min_stock || 5}`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              isZero ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {isZero ? 'Zerado' : 'Baixo'}
                            </span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                              {product.stock_type === 'serializado' ? 'A' : 'B'}
                            </span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </Card>
          </div>

          {/* Estoque por Nome (abas por categoria) */}
          <StockByNameCard products={products} allTrialIds={allTrialIds} />
        </TabsContent>

        {/* PRODUTO (A) SERIALIZADO */}
        <TabsContent value="serialized" className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <p className="text-sm text-slate-600">Produtos com número de série único</p>
            <Button onClick={() => { setSelectedProduct(null); setSerializedFormOpen(true); }} className="bg-[#6B3FA0] hover:bg-[#834CB8] w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Novo Produto (A)
            </Button>
          </div>

          {/* Filters - Desktop */}
          <Card className="p-4 hidden lg:block">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label className="text-sm mb-2">Buscar</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Buscar por produto, NS, marca..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                  {searchTerm && (
                    <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearchTerm('')}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="w-48">
                <Label className="text-sm mb-2">Categoria</Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    {Object.entries(categoryLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-40">
                <Label className="text-sm mb-2">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="disponivel">Disponível</SelectItem>
                    <SelectItem value="reservado">Reservado</SelectItem>
                    <SelectItem value="vendido">Vendido</SelectItem>
                    <SelectItem value="indisponivel">Indisponível</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button variant="outline" onClick={clearFilters}>Limpar</Button>
            </div>
          </Card>

          {/* Filters - Mobile */}
          <div className="lg:hidden space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
              {searchTerm && (
                <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearchTerm('')}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="w-full">
                  <Filter className="h-4 w-4 mr-2" />
                  Filtros
                  {(categoryFilter !== 'all' || statusFilter !== 'all') && (
                    <span className="ml-2 bg-[#6B3FA0] text-white text-xs px-2 py-0.5 rounded-full">Ativos</span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[80vh]">
                <SheetHeader><SheetTitle>Filtros</SheetTitle></SheetHeader>
                <div className="mt-6"><FiltersContent activeTab="serialized" /></div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Table - Desktop */}
          <Card className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Produto</TableHead>
                  <TableHead>NS</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Marca/Modelo</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead className="text-right">Preço de Venda</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.filter(p => p.stock_type === 'serializado' && !allTrialIds.has(p.id) && p.status !== 'descartado').length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-slate-500">Nenhum produto encontrado</TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.filter(p => p.stock_type === 'serializado' && !allTrialIds.has(p.id) && p.status !== 'descartado').map(product => (
                    <TableRow key={product.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => handleRowClick(product)}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell className="text-sm text-slate-600">{product.serial_number}</TableCell>
                      <TableCell>{categoryLabels[product.category]}</TableCell>
                      <TableCell className="text-sm">{product.brand} {product.model}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(product.cost_price)}</TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">{formatCurrency(product.sale_price)}</TableCell>
                      <TableCell>
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                          product.status === 'disponivel' ? 'bg-emerald-100 text-emerald-700' :
                          product.status === 'reservado' ? 'bg-amber-100 text-amber-700' :
                          product.status === 'vendido' ? 'bg-slate-100 text-slate-700' :
                          product.status === 'indisponivel' ? 'bg-zinc-200 text-zinc-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {product.status === 'disponivel' ? 'Disponível' :
                           product.status === 'reservado' ? 'Reservado' :
                           product.status === 'vendido' ? 'Vendido' :
                           product.status === 'indisponivel' ? 'Indisponível' : 'Baixo'}
                        </span>
                      </TableCell>
                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()} onPointerDown={markActionTap}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(product)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            {product.status === 'vendido' && !product.client_id && (
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAssociateOpen(true); }}>
                                <UserPlus className="h-4 w-4 mr-2" />
                                Associar Cliente
                              </DropdownMenuItem>
                            )}
                            {product.substitution_stage !== 'aguardando_conserto' && (
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setSubstituteOpen(true); }}>
                                <ArrowLeftRight className="h-4 w-4 mr-2" />
                                Substituir Aparelho
                              </DropdownMenuItem>
                            )}
                            {currentUser?.role === 'admin' && (
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDiscardOpen(true); }} className="text-orange-600">
                                <PackageX className="h-4 w-4 mr-2" />
                                Dar Baixa
                              </DropdownMenuItem>
                            )}
                            {currentUser?.role === 'admin' && (
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>

          {/* Cards - Mobile */}
          <div className="lg:hidden space-y-3">
            {filteredProducts.filter(p => p.stock_type === 'serializado' && !allTrialIds.has(p.id) && p.status !== 'descartado').length === 0 ? (
              <Card className="p-8 text-center text-slate-500">Nenhum produto encontrado</Card>
            ) : (
              filteredProducts.filter(p => p.stock_type === 'serializado' && !allTrialIds.has(p.id) && p.status !== 'descartado').map(product => (
                <Card key={product.id} className="p-4 cursor-pointer" onClick={() => handleRowClick(product)}>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-slate-900">{product.name}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            product.status === 'disponivel' ? 'bg-emerald-100 text-emerald-700' :
                            product.status === 'reservado' ? 'bg-amber-100 text-amber-700' :
                            product.status === 'indisponivel' ? 'bg-zinc-200 text-zinc-700' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {product.status === 'disponivel' ? 'Disponível' : product.status === 'reservado' ? 'Reservado' : product.status === 'indisponivel' ? 'Indisponível' : 'Vendido'}
                          </span>
                        </div>
                        <div className="text-sm text-slate-600">
                          NS: {product.serial_number} • {categoryLabels[product.category]}
                        </div>
                        {(product.brand || product.model) && (
                          <div className="text-sm text-slate-600">
                            {product.brand} {product.model}
                          </div>
                        )}
                      </div>
                      {/* O menu é renderizado em portal, mas o clique ainda borbulha pelo React até o
                          card (abrindo os detalhes). Isolamos o toque aqui para cada ação funcionar direto. */}
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={markActionTap}
                      >
                        <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()} onPointerDown={markActionTap}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(product)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          {product.status === 'vendido' && !product.client_id && (
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAssociateOpen(true); }}>
                              <UserPlus className="h-4 w-4 mr-2" />
                              Associar Cliente
                            </DropdownMenuItem>
                          )}
                          {product.substitution_stage !== 'aguardando_conserto' && (
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setSubstituteOpen(true); }}>
                              <ArrowLeftRight className="h-4 w-4 mr-2" />
                              Substituir Aparelho
                            </DropdownMenuItem>
                          )}
                          {currentUser?.role === 'admin' && (
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDiscardOpen(true); }} className="text-orange-600">
                              <PackageX className="h-4 w-4 mr-2" />
                              Dar Baixa
                            </DropdownMenuItem>
                          )}
                          {currentUser?.role === 'admin' && (
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      </div>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span className="text-slate-500">Custo: <span className="font-semibold text-slate-800">{formatCurrency(product.cost_price)}</span></span>
                      <span className="text-slate-500">Venda: <span className="font-semibold text-emerald-700">{formatCurrency(product.sale_price)}</span></span>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* TRIAL - Produtos de trial (não vendáveis) e em testes ativos */}
        <TabsContent value="trial" className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <p className="text-sm text-slate-600">Aparelhos de trial — destinados a testes, não à venda</p>
              <p className="text-xs text-slate-400">Estes produtos não aparecem na aba Produto (A)</p>
            </div>
            {currentUser?.role === 'admin' && (
              <Button
                onClick={() => { setSelectedProduct(null); setTrialFormOpen(true); }}
                className="bg-[#6B3FA0] hover:bg-[#834CB8]"
              >
                <Plus className="h-4 w-4 mr-2" />
                Novo Trial
              </Button>
            )}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={trialSearch}
              onChange={(e) => setTrialSearch(e.target.value)}
              placeholder="Buscar por aparelho, NS, cliente ou nº do teste..."
              className="pl-9"
            />
          </div>

          {trialProducts.length === 0 ? (
            <Card className="p-8 text-center text-slate-500">
              <Ear className="h-10 w-10 mx-auto mb-2 text-slate-300" />
              <p className="font-medium">Nenhum aparelho de trial cadastrado</p>
              <p className="text-sm text-slate-400 mt-1">Clique em "Novo Trial" para cadastrar um aparelho de teste</p>
            </Card>
          ) : filteredTrialProducts.length === 0 ? (
            <Card className="p-8 text-center text-slate-500">
              <Search className="h-8 w-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium">Nenhum aparelho encontrado</p>
              <p className="text-sm text-slate-400 mt-1">Ajuste a busca para ver outros aparelhos de trial</p>
            </Card>
          ) : (
            <>
              {/* Desktop Table */}
              <Card className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead>Produto</TableHead>
                      <TableHead>NS</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Status Teste</TableHead>
                      <TableHead>Período</TableHead>
                      <TableHead className="text-right">Custo</TableHead>
                      <TableHead className="text-center">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTrialProducts.map(product => {
                      const trialInfo = trialProductMap[product.id];
                      const test = trialInfo?.test;
                      return (
                        <TableRow key={product.id} className={`cursor-pointer ${test ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-slate-50'}`} onClick={() => handleRowClick(product, 'trial')}>
                          <TableCell className="font-medium">{product.name}</TableCell>
                          <TableCell className="text-sm text-slate-600">{product.serial_number}</TableCell>
                          <TableCell className="text-sm">{test?.client_name || '-'}</TableCell>
                          <TableCell>
                            <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                              test?.status === 'em_teste' ? 'bg-blue-100 text-blue-700' :
                              test?.status === 'teste_estendido' ? 'bg-amber-100 text-amber-700' :
                              test?.status === 'teste_agendado' ? 'bg-purple-100 text-purple-700' :
                              test?.status === 'teste_pendente' ? 'bg-red-100 text-red-700' :
                              'bg-violet-100 text-violet-700'
                            }`}>
                              {test?.status === 'em_teste' ? 'Em Teste' :
                               test?.status === 'teste_estendido' ? 'Estendido' :
                               test?.status === 'teste_agendado' ? 'Agendado' :
                               test?.status === 'teste_pendente' ? 'Pendente' :
                               'Trial'}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {test ? `${formatLocalDate(test.start_date)} → ${formatLocalDate(test.end_date)}` : '-'}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-slate-600">{formatCurrency(product.cost_price)}</TableCell>
                          <TableCell className="text-center" onClick={(e) => e.stopPropagation()} onPointerDown={markActionTap}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => { setSelectedProduct(product); setTrialFormOpen(true); }}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                                {currentUser?.role === 'admin' && (
                                  <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDiscardOpen(true); }} className="text-orange-600">
                                    <PackageX className="h-4 w-4 mr-2" />
                                    Dar Baixa
                                  </DropdownMenuItem>
                                )}
                                {currentUser?.role === 'admin' && (
                                  <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Excluir
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>

              {/* Mobile Cards */}
              <div className="lg:hidden space-y-3">
                {filteredTrialProducts.map(product => {
                  const trialInfo = trialProductMap[product.id];
                  const test = trialInfo?.test;
                  return (
                    <Card key={product.id} className={`p-4 cursor-pointer ${test ? 'border-amber-300 bg-amber-50' : ''}`} onClick={() => handleRowClick(product, 'trial')}>
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-slate-900">{product.name}</span>
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                                test?.status === 'em_teste' ? 'bg-blue-100 text-blue-700' :
                                test?.status === 'teste_estendido' ? 'bg-amber-100 text-amber-700' :
                                test?.status === 'teste_agendado' ? 'bg-purple-100 text-purple-700' :
                                test?.status === 'teste_pendente' ? 'bg-red-100 text-red-700' :
                                'bg-violet-100 text-violet-700'
                              }`}>
                                {test?.status === 'em_teste' ? 'Em Teste' :
                                 test?.status === 'teste_estendido' ? 'Estendido' :
                                 test?.status === 'teste_agendado' ? 'Agendado' :
                                 test?.status === 'teste_pendente' ? 'Pendente' : 'Trial'}
                              </span>
                            </div>
                            <div className="text-sm text-slate-600">
                              NS: {product.serial_number}
                            </div>
                            <div className="text-sm text-slate-600 mt-1">
                              Cliente: {test?.client_name || '-'}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              {test ? `${formatLocalDate(test.start_date)} → ${formatLocalDate(test.end_date)}` : ''}
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()} onPointerDown={markActionTap}>
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setTrialFormOpen(true); }}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              {currentUser?.role === 'admin' && (
                                <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDiscardOpen(true); }} className="text-orange-600">
                                  <PackageX className="h-4 w-4 mr-2" />
                                  Dar Baixa
                                </DropdownMenuItem>
                              )}
                              {currentUser?.role === 'admin' && (
                                <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Excluir
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div className="text-sm">
                          <span className="text-slate-500">Custo: <span className="font-semibold text-slate-700">{formatCurrency(product.cost_price)}</span></span>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>

        {/* PRODUTO (B) QUANTIDADE */}
        <TabsContent value="non-serialized" className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <p className="text-sm text-slate-600">Produtos com controle por quantidade</p>
            <Button onClick={() => { setSelectedProduct(null); setNonSerializedFormOpen(true); }} className="bg-[#6B3FA0] hover:bg-[#834CB8] w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Novo Produto (B)
            </Button>
          </div>

          {/* Filters - Desktop */}
          <Card className="p-4 hidden lg:block">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label className="text-sm mb-2">Buscar</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input placeholder="Buscar por produto..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
                  {searchTerm && (
                    <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearchTerm('')}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="w-48">
                <Label className="text-sm mb-2">Categoria</Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    {Object.entries(categoryLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button variant="outline" onClick={clearFilters}>Limpar</Button>
            </div>
          </Card>

          {/* Filters - Mobile */}
          <div className="lg:hidden space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
              {searchTerm && (
                <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7" onClick={() => setSearchTerm('')}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="w-full">
                  <Filter className="h-4 w-4 mr-2" />
                  Filtros
                  {categoryFilter !== 'all' && (
                    <span className="ml-2 bg-[#6B3FA0] text-white text-xs px-2 py-0.5 rounded-full">Ativos</span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[80vh]">
                <SheetHeader><SheetTitle>Filtros</SheetTitle></SheetHeader>
                <div className="mt-6"><FiltersContent activeTab="non-serialized" /></div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Table - Desktop */}
          <Card className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-center">Quantidade</TableHead>
                  <TableHead className="text-center">Mínimo</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                  <TableHead className="text-right">Preço de Venda</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.filter(p => p.stock_type === 'nao_serializado').length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-slate-500">Nenhum produto encontrado</TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.filter(p => p.stock_type === 'nao_serializado').map(product => (
                    <TableRow key={product.id} className="hover:bg-slate-50">
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>{categoryLabels[product.category]}</TableCell>
                      <TableCell className="text-center font-semibold">{product.quantity || 0}</TableCell>
                      <TableCell className="text-center text-sm text-slate-600">{product.min_stock || 5}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(product.cost_price)}</TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">{formatCurrency(product.sale_price)}</TableCell>
                      <TableCell>
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                          product.quantity > (product.min_stock || 5) ? 'bg-emerald-100 text-emerald-700' :
                          product.quantity > 0 ? 'bg-amber-100 text-amber-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {product.quantity > (product.min_stock || 5) ? 'OK' : product.quantity > 0 ? 'Baixo' : 'Zerado'}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(product)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustmentData({ type: 'entrada', quantity: '', reason: '', notes: '' }); setAdjustOpen(true); }}>
                              <Edit3 className="h-4 w-4 mr-2" />
                              Ajustar Quantidade
                            </DropdownMenuItem>
                            {currentUser?.role === 'admin' && (
                              <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>

          {/* Cards - Mobile */}
          <div className="lg:hidden space-y-3">
            {filteredProducts.filter(p => p.stock_type === 'nao_serializado').length === 0 ? (
              <Card className="p-8 text-center text-slate-500">Nenhum produto encontrado</Card>
            ) : (
              filteredProducts.filter(p => p.stock_type === 'nao_serializado').map(product => (
                <Card key={product.id} className="p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-slate-900">{product.name}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            product.quantity > (product.min_stock || 5) ? 'bg-emerald-100 text-emerald-700' :
                            product.quantity > 0 ? 'bg-amber-100 text-amber-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {product.quantity > (product.min_stock || 5) ? 'OK' : product.quantity > 0 ? 'Baixo' : 'Zero'}
                          </span>
                        </div>
                        <div className="text-sm text-slate-600">
                          {categoryLabels[product.category]} • Qtd: {product.quantity || 0} • Mín: {product.min_stock || 5}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(product)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustmentData({ type: 'entrada', quantity: '', reason: '', notes: '' }); setAdjustOpen(true); }}>
                            <Edit3 className="h-4 w-4 mr-2" />
                            Ajustar Quantidade
                          </DropdownMenuItem>
                          {currentUser?.role === 'admin' && (
                            <DropdownMenuItem onClick={() => { setSelectedProduct(product); setDeleteOpen(true); }} className="text-red-600">
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span className="text-slate-500">Custo: <span className="font-semibold text-slate-800">{formatCurrency(product.cost_price)}</span></span>
                      <span className="text-slate-500">Venda: <span className="font-semibold text-emerald-700">{formatCurrency(product.sale_price)}</span></span>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* SERVIÇOS */}
        <TabsContent value="services" className="space-y-4">
          <ServicesTab />
        </TabsContent>

        {/* BAIXAS */}
        <TabsContent value="discards" className="space-y-4">
          <DiscardsTab
            products={products}
            currentUser={currentUser}
            onDelete={(product) => { setSelectedProduct(product); setDeleteOpen(true); }}
          />
        </TabsContent>

        {/* CADASTRO ASSISTIDO POR IMAGEM */}
        {currentUser?.role === 'admin' && (
          <TabsContent value="assisted" className="space-y-4">
            <AssistedRegistrationTab onSaved={loadData} />
          </TabsContent>
        )}

        {/* MOVIMENTAÇÕES */}
        <TabsContent value="movements" className="space-y-4">
          {/* Filters - Desktop */}
          <Card className="p-4 hidden lg:block">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label className="text-sm mb-2">Buscar</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    value={movementSearch}
                    onChange={(e) => setMovementSearch(e.target.value)}
                    placeholder="Produto, motivo ou usuário..."
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="w-48">
                <Label className="text-sm mb-2">Tipo</Label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="entrada">Entrada</SelectItem>
                    <SelectItem value="saida">Saída</SelectItem>
                    <SelectItem value="ajuste">Ajuste</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button variant="outline" onClick={() => setTypeFilter('all')}>Limpar</Button>
            </div>
          </Card>

          {/* Filters - Mobile */}
          <div className="lg:hidden space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="Buscar produto, motivo ou usuário..."
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os Tipos</SelectItem>
                <SelectItem value="entrada">Entrada</SelectItem>
                <SelectItem value="saida">Saída</SelectItem>
                <SelectItem value="ajuste">Ajuste</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table - Desktop */}
          <Card className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-center">Qtd</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Usuário</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMovements.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-slate-500">Nenhuma movimentação encontrada</TableCell>
                  </TableRow>
                ) : (
                  filteredMovements.map(movement => (
                    <TableRow key={movement.id} className="hover:bg-slate-50">
                      <TableCell>{formatLocalDate(movement.created_date)}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          movement.type === 'entrada' ? 'bg-emerald-100 text-emerald-700' :
                          movement.type === 'saida' ? 'bg-red-100 text-red-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {movement.type === 'entrada' ? <TrendingUp className="h-3.5 w-3.5" /> : 
                           movement.type === 'saida' ? <TrendingDown className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                          {movement.type === 'entrada' ? 'Entrada' : movement.type === 'saida' ? 'Saída' : 'Ajuste'}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{movement.product_name}</TableCell>
                      <TableCell className="text-center font-semibold">
                        {movement.type === 'entrada' ? '+' : movement.type === 'saida' ? '-' : ''}{movement.quantity}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">{movement.reason || '-'}</TableCell>
                      <TableCell className="text-sm text-slate-600">{movement.created_by || '-'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>

          {/* Cards - Mobile */}
          <div className="lg:hidden space-y-3">
            {filteredMovements.length === 0 ? (
              <Card className="p-8 text-center text-slate-500">Nenhuma movimentação encontrada</Card>
            ) : (
              filteredMovements.map(movement => (
                <Card key={movement.id} className="p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        movement.type === 'entrada' ? 'bg-emerald-100 text-emerald-700' :
                        movement.type === 'saida' ? 'bg-red-100 text-red-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {movement.type === 'entrada' ? <TrendingUp className="h-3 w-3" /> : 
                         movement.type === 'saida' ? <TrendingDown className="h-3 w-3" /> : <Edit3 className="h-3 w-3" />}
                        {movement.type === 'entrada' ? 'Entrada' : movement.type === 'saida' ? 'Saída' : 'Ajuste'}
                      </span>
                      <span className="text-sm text-slate-600">{formatLocalDate(movement.created_date)}</span>
                    </div>
                    <div>
                      <p className="font-medium">{movement.product_name}</p>
                      <p className="text-sm text-slate-600">
                        Qtd: {movement.type === 'entrada' ? '+' : movement.type === 'saida' ? '-' : ''}{movement.quantity}
                      </p>
                      <p className="text-sm text-slate-600">Motivo: {movement.reason || '-'}</p>
                      <p className="text-xs text-slate-500">Usuário: {movement.created_by || '-'}</p>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Forms */}
      <SerializedProductForm open={serializedFormOpen} onOpenChange={setSerializedFormOpen} product={selectedProduct} onSuccess={loadData} />
      <NonSerializedProductForm open={nonSerializedFormOpen} onOpenChange={setNonSerializedFormOpen} product={selectedProduct} onSuccess={loadData} />

      {/* Adjustment Dialog */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajustar Quantidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tipo de Movimentação</Label>
              <Select value={adjustmentData.type} onValueChange={(v) => setAdjustmentData({ ...adjustmentData, type: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="saida">Saída</SelectItem>
                  <SelectItem value="ajuste">Ajuste</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Quantidade</Label>
              <Input type="number" value={adjustmentData.quantity} onChange={(e) => setAdjustmentData({ ...adjustmentData, quantity: e.target.value })} />
            </div>
            <div>
              <Label>Motivo</Label>
              <Input value={adjustmentData.reason} onChange={(e) => setAdjustmentData({ ...adjustmentData, reason: e.target.value })} placeholder="Ex: Compra, Venda, Perda" />
            </div>
            <div>
              <Label>Observação (opcional)</Label>
              <Input value={adjustmentData.notes} onChange={(e) => setAdjustmentData({ ...adjustmentData, notes: e.target.value })} />
            </div>
            {selectedProduct && (
              <div className="bg-slate-50 p-3 rounded">
                <p className="text-sm text-slate-600">Estoque Atual: <span className="font-bold">{selectedProduct.quantity}</span></p>
                {adjustmentData.type !== 'ajuste' && adjustmentData.quantity && (
                  <p className="text-sm text-slate-600">Novo Estoque: <span className="font-bold">
                    {adjustmentData.type === 'entrada' ? selectedProduct.quantity + Number(adjustmentData.quantity) : selectedProduct.quantity - Number(adjustmentData.quantity)}
                  </span></p>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>Cancelar</Button>
            <Button onClick={handleAdjustment} className="bg-[#6B3FA0] hover:bg-[#834CB8]">Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete}>Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Trial Product Form */}
      <TrialProductForm
        open={trialFormOpen}
        onOpenChange={setTrialFormOpen}
        product={selectedProduct}
        onSuccess={loadData}
      />

      {/* Discard Product Dialog */}
      <DiscardProductDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        product={selectedProduct}
        onSuccess={loadData}
      />

      {/* Associate Product Dialog */}
      <AssociateProductDialog
        open={associateOpen}
        onOpenChange={setAssociateOpen}
        product={selectedProduct}
        onAssociated={loadData}
      />

      {/* Substitute Product Dialog */}
      <SubstituteProductDialog
        open={substituteOpen}
        onOpenChange={setSubstituteOpen}
        product={selectedProduct}
        onSubstituted={loadData}
      />
    </div>
  );
}
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Registra uma venda interna (consumo interno) de produtos com controle por quantidade (Produto B):
// baixa o estoque, grava a movimentação e cria o registro da venda interna.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const items = rawItems
      .map((i) => ({
        product_id: i.product_id,
        quantity: Math.floor(Number(i.quantity) || 0)
      }))
      .filter((i) => i.product_id && i.quantity > 0);

    if (items.length === 0) {
      return Response.json({ error: 'Selecione ao menos um produto' }, { status: 400 });
    }

    const ids = [...new Set(items.map((i) => i.product_id))];
    const productsPage = await base44.asServiceRole.entities.Product.filter(
      { id: { $in: ids } },
      { limit: 200 }
    );
    const byId = {};
    for (const p of productsPage.items || []) byId[p.id] = p;

    for (const item of items) {
      const product = byId[item.product_id];
      if (!product) {
        return Response.json({ error: 'Produto não encontrado' }, { status: 404 });
      }
      if (product.stock_type !== 'nao_serializado') {
        return Response.json(
          { error: `${product.name} não é um produto com controle por quantidade` },
          { status: 400 }
        );
      }
      if (item.quantity > (product.quantity || 0)) {
        return Response.json(
          { error: `Estoque insuficiente para ${product.name} (disponível: ${product.quantity || 0})` },
          { status: 400 }
        );
      }
    }

    // Número sequencial da venda interna
    const existing = await base44.asServiceRole.entities.InternalSale.list('-created_date', 500);
    let maxNumber = 0;
    for (const sale of existing) {
      const match = (sale.sale_number || '').match(/^VNI-(\d+)$/);
      if (match) maxNumber = Math.max(maxNumber, parseInt(match[1], 10));
    }
    const saleNumber = `VNI-${String(maxNumber + 1).padStart(4, '0')}`;
    const saleDate = body.sale_date || new Date().toISOString().slice(0, 10);

    const saleItems = items.map((item) => {
      const product = byId[item.product_id];
      const unitCost = Number(product.cost_price) || 0;
      return {
        product_id: product.id,
        product_name: product.name,
        quantity: item.quantity,
        unit_cost: unitCost,
        total: unitCost * item.quantity
      };
    });
    const totalCost = saleItems.reduce((sum, i) => sum + i.total, 0);

    const internalSale = await base44.asServiceRole.entities.InternalSale.create({
      sale_number: saleNumber,
      sale_date: saleDate,
      items: saleItems,
      total_cost: totalCost,
      reason: (body.reason || '').trim() || 'Consumo interno',
      notes: (body.notes || '').trim(),
      created_by_name: user.full_name || user.email
    });

    // Baixa de estoque + movimentações
    const movements = await Promise.allSettled(
      items.map(async (item) => {
        const product = byId[item.product_id];
        const newQuantity = Math.max(0, (product.quantity || 0) - item.quantity);
        const minStock = product.min_stock ?? 5;
        await base44.asServiceRole.entities.Product.update(product.id, {
          quantity: newQuantity,
          status: newQuantity <= minStock ? 'baixo_estoque' : 'disponivel'
        });
        await base44.asServiceRole.entities.StockMovement.create({
          product_id: product.id,
          product_name: product.name,
          type: 'saida',
          quantity: item.quantity,
          reason: `Venda interna ${saleNumber}`,
          reference_id: internalSale.id,
          sale_date: saleDate
        });
        return product.id;
      })
    );

    const failed = movements.filter((m) => m.status === 'rejected').length;
    if (failed > 0) {
      return Response.json(
        {
          error: 'A venda interna foi registrada, mas a baixa de estoque falhou em alguns itens. Confira o estoque.',
          sale_number: saleNumber
        },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      sale_number: saleNumber,
      total_cost: totalCost,
      items_count: saleItems.length
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
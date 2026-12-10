import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Mantém o estoque coerente com os testes:
// - aparelho associado a um teste ativo sai do estoque (status em_teste) + movimentação de saída;
// - teste finalizado (ou aparelho retirado do teste) devolve o aparelho ao estoque + movimentação de entrada.
const ACTIVE_TEST_STATUSES = ['em_teste', 'teste_estendido', 'teste_agendado', 'teste_pendente'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { test_id } = await req.json().catch(() => ({}));
    if (!test_id) {
      return Response.json({ error: 'test_id is required' }, { status: 400 });
    }

    const test = await base44.asServiceRole.entities.Test
      .get(test_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!test) {
      return Response.json({ success: true, skipped: 'teste não encontrado' });
    }

    // Aparelhos em uso por testes ativos
    const activeTestsPage = await base44.asServiceRole.entities.Test.filter(
      { status: { $in: ACTIVE_TEST_STATUSES } },
      { limit: 500 }
    );
    const inUse = {};
    for (const activeTest of activeTestsPage.items || []) {
      for (const device of activeTest.devices || []) {
        if (device.product_id) inUse[device.product_id] = activeTest;
      }
    }

    const released = [];
    const withdrawn = [];

    // 1) Devolver ao estoque aparelhos que não estão mais em teste ativo
    const inTestPage = await base44.asServiceRole.entities.Product.filter(
      { status: 'em_teste' },
      { limit: 500 }
    );
    for (const product of inTestPage.items || []) {
      if (inUse[product.id]) continue;
      await base44.asServiceRole.entities.Product.update(product.id, { status: 'disponivel' });
      await base44.asServiceRole.entities.StockMovement.create({
        product_id: product.id,
        product_name: product.name,
        type: 'entrada',
        quantity: 1,
        reason: `Retorno ao estoque — teste ${test.test_number || ''} finalizado`.trim(),
        reference_id: test.id
      });
      released.push(product.id);
    }

    // 2) Dar baixa nos aparelhos do teste (quando o teste está ativo)
    if (ACTIVE_TEST_STATUSES.includes(test.status)) {
      for (const device of test.devices || []) {
        if (!device.product_id) continue;
        const product = await base44.asServiceRole.entities.Product
          .get(device.product_id)
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
        if (!product) continue;
        if (['em_teste', 'vendido', 'descartado'].includes(product.status)) continue;

        await base44.asServiceRole.entities.Product.update(product.id, { status: 'em_teste' });
        await base44.asServiceRole.entities.StockMovement.create({
          product_id: product.id,
          product_name: product.name,
          type: 'saida',
          quantity: 1,
          reason: `Teste ${test.test_number || ''} — aparelho em teste`.trim(),
          reference_id: test.id
        });
        withdrawn.push(product.id);
      }
    }

    return Response.json({
      success: true,
      test_number: test.test_number,
      status: test.status,
      withdrawn: withdrawn.length,
      released: released.length
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
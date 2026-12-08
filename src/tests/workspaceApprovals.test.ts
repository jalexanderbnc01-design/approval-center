import assert from 'node:assert/strict';
import { safeStorage } from '../lib/storage';
import { ApprovalService, liveSlateAdapter } from '../services/ApprovalService';
import { EventService } from '../services/EventService';
import { IntegrationService } from '../services/IntegrationService';
import { RequestService } from '../services/RequestService';

async function runTests() {
  const results: Array<{ name: string; status: 'PASS' | 'FAIL'; detail?: string }> = [];

  async function test(name: string, fn: () => Promise<void> | void) {
    try {
      await fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({ name, status: 'FAIL', detail: msg });
      throw err;
    }
  }

  RequestService.resetAll();
  RequestService.setMode('simulation');

  let lifecycleReqId = '';

  await test('Steps 1-5: AI submits G1 request -> enters WAITING -> human approves -> structured decision emitted', async () => {
    const createRes = await IntegrationService.handleApiRequest(
      'POST',
      '/api/approvals/request',
      {
        schemaVersion: 1,
        taskId: 'TASK-TEST-100',
        workflowId: 'WF-TEST-100',
        idempotencyKey: 'test-idem-100',
        source: { system: 'Slate AI', agentId: 'slate-ai-operator', type: 'ai' },
        title: 'Test G1->G2->G3 Lifecycle Request',
        description: 'Automated test request with G2 sensitive step.',
        requestType: 'task_confirmation',
        approvalGate: 'G1',
        category: 'Verification',
        priority: 'high',
        risk: 'medium',
        estimatedCost: { amount: 1.2, currency: 'USD' },
        estimatedMinutes: 5,
        proposedActions: [
          { actionId: 'ACT-1', capability: 'notes.read', description: 'Read notes', required: true },
          { actionId: 'ACT-2', capability: 'system.write', description: 'Write sensitive file', required: true, requiresGate: 'G2', risk: 'critical' },
        ],
        expectedOutput: 'Verified test deliverable',
      },
    );
    assert.equal(createRes.status, 201);
    lifecycleReqId = String(createRes.body.requestId);

    const pending = RequestService.list({ status: 'pending_approval' });
    assert.ok(pending.some((r) => r.requestId === lifecycleReqId));

    const waitRes = await IntegrationService.handleApiRequest(
      'POST',
      `/api/approvals/${lifecycleReqId}/wait`,
      { runId: 'RUN-TEST-100' },
    );
    assert.equal(waitRes.status, 200);
    assert.equal(waitRes.body.status, 'waiting');
    assert.ok(String(waitRes.body.resumeRef).includes(lifecycleReqId));

    const g1Decision = await ApprovalService.executeControl({
      requestId: lifecycleReqId,
      control: 'approve_and_run',
      actor: 'workspace-owner',
      actorType: 'human',
      additionalInstructions: 'Use staging only',
      confirmedSensitive: true,
    });
    assert.equal(g1Decision.ok, true);
    if (!g1Decision.ok) return;
    assert.equal(g1Decision.decision.approvedBy, 'workspace-owner');
    assert.equal(g1Decision.decision.additionalInstructions, 'Use staging only');
    assert.equal(g1Decision.request.status, 'waiting');
    assert.equal(g1Decision.request.approvalGate, 'G2');
    assert.equal(g1Decision.request.proposedActions[0].status, 'completed');
    assert.equal(g1Decision.request.proposedActions[1].status, 'waiting_g2');
  });

  await test('Steps 6-9: G2 changes requested -> AI revises (requires renewed approval) -> re-approved -> resumes without restarting Step 1 -> G3 Product Review', async () => {
    const g2Reject = await ApprovalService.executeControl({
      requestId: lifecycleReqId,
      control: 'request_changes',
      actor: 'workspace-owner',
      actorType: 'human',
      additionalInstructions: 'Narrow write path to /staging/out.md',
    });
    assert.equal(g2Reject.ok, true);
    if (!g2Reject.ok) return;
    assert.equal(g2Reject.request.status, 'changes_requested');

    const reviseRes = await IntegrationService.invokeCapability('approval.update', {
      requestId: lifecycleReqId,
      patch: {
        description: 'Revised to write only to /staging/out.md',
        affectedResources: ['/staging/out.md'],
      },
      revisionReason: 'Applied operator staging constraint',
    });
    assert.equal(reviseRes.ok, true);
    assert.equal(reviseRes.body.revision, 2);
    assert.equal(reviseRes.body.status, 'pending_approval');

    const reapprove = await ApprovalService.executeControl({
      requestId: lifecycleReqId,
      control: 'approve_and_run',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(reapprove.ok, true);
    if (!reapprove.ok) return;

    if (reapprove.request.status === 'waiting') {
      const g2Final = await ApprovalService.executeControl({
        requestId: lifecycleReqId,
        control: 'approve_and_run',
        actor: 'workspace-owner',
        actorType: 'human',
        confirmedSensitive: true,
      });
      assert.equal(g2Final.ok, true);
      if (!g2Final.ok) return;
      assert.equal(g2Final.request.status, 'product_review');
      assert.equal(g2Final.request.approvalGate, 'G3');
      assert.ok(g2Final.request.deliverable);
    }
  });

  await test('Steps 10-13: G3 Product Review approved -> Completed -> Audit log recorded -> Persistence verified', async () => {
    const inReview = RequestService.list({ status: 'product_review' });
    assert.ok(inReview.some((r) => r.requestId === lifecycleReqId));

    const g3Approve = await ApprovalService.executeControl({
      requestId: lifecycleReqId,
      control: 'approve',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(g3Approve.ok, true);
    if (!g3Approve.ok) return;
    assert.equal(g3Approve.request.status, 'completed');

    const auditEvents = EventService.list({ requestId: lifecycleReqId });
    assert.ok(auditEvents.length >= 5);
    assert.ok(auditEvents.some((e) => e.eventType === 'product.approved'));
    assert.ok(auditEvents.some((e) => e.eventType === 'execution.completed'));

    const storedRaw = safeStorage.getItem('slate_wa_requests_v2');
    assert.ok(storedRaw);
    const parsed = JSON.parse(storedRaw) as Array<{ requestId: string; status: string }>;
    const persisted = parsed.find((r) => r.requestId === lifecycleReqId);
    assert.equal(persisted?.status, 'completed');
  });

  await test('Edge case: Invalid request schema rejected cleanly', async () => {
    const res = await IntegrationService.handleApiRequest('POST', '/api/approvals/request', {
      schemaVersion: 1,
      title: '',
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
  });

  await test('Edge case: Duplicate request prevented via idempotencyKey', async () => {
    const first = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-DUP-1',
      idempotencyKey: 'dup-key-999',
      source: { system: 'Ollama', agentId: 'ollama-local', type: 'ai' },
      title: 'Idempotent Request',
      description: 'First submission',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Test',
      priority: 'low',
      risk: 'low',
      estimatedCost: { amount: 0, currency: 'USD' },
      expectedOutput: 'Output',
    });
    const second = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-DUP-1',
      idempotencyKey: 'dup-key-999',
      source: { system: 'Ollama', agentId: 'ollama-local', type: 'ai' },
      title: 'Idempotent Request',
      description: 'Duplicate submission',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Test',
      priority: 'low',
      risk: 'low',
      estimatedCost: { amount: 0, currency: 'USD' },
      expectedOutput: 'Output',
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (first.ok && second.ok) {
      assert.equal(second.duplicate, true);
      assert.equal(second.request.requestId, first.request.requestId);
    }
  });

  await test('Edge case: Expired request blocked from approval/execution', async () => {
    const created = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-EXP-1',
      source: { system: 'Slate AI', agentId: 'slate-ai-operator', type: 'ai' },
      title: 'Expired Request Test',
      description: 'Already past deadline',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Test',
      priority: 'low',
      risk: 'low',
      estimatedCost: { amount: 0, currency: 'USD' },
      expectedOutput: 'None',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const decisionRes = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve_and_run',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(decisionRes.ok, false);
    if (!decisionRes.ok) {
      assert.equal(decisionRes.code, 'EXPIRED');
    }
  });

  await test('Edge case: Rejected request blocked from invalid transitions & execution', async () => {
    const created = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-REJ-1',
      source: { system: 'OpenClaw', agentId: 'openclaw-1', type: 'ai' },
      title: 'Rejected Execution Block Test',
      description: 'Should stay rejected',
      requestType: 'terminal_command',
      approvalGate: 'G1',
      category: 'System',
      priority: 'medium',
      risk: 'high',
      estimatedCost: { amount: 0.1, currency: 'USD' },
      expectedOutput: 'Shell output',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const rej = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'reject',
      actor: 'workspace-owner',
      actorType: 'human',
      explanation: 'Unsafe shell command',
    });
    assert.equal(rej.ok, true);

    const invalidExec = RequestService.applyInternalTransition(created.request.requestId, 'running');
    assert.equal(invalidExec.ok, false);

    const retryApprove = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve_and_run',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(retryApprove.ok, false);
    if (!retryApprove.ok) {
      assert.equal(retryApprove.code, 'INVALID_STATE');
    }
  });

  await test('Edge case: Required proposed actions cannot be silently removed', async () => {
    const created = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-REQACT-1',
      source: { system: 'Slate AI', agentId: 'slate-ai-operator', type: 'ai' },
      title: 'Required Action Enforcement',
      description: 'Test omitting required action',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Test',
      priority: 'medium',
      risk: 'low',
      estimatedCost: { amount: 0.1, currency: 'USD' },
      proposedActions: [
        { actionId: 'REQ-1', capability: 'notes.read', description: 'Mandatory step', required: true },
        { actionId: 'OPT-1', capability: 'tasks.create', description: 'Optional step', required: false },
      ],
      expectedOutput: 'Output',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const attempt = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve_selected',
      actor: 'workspace-owner',
      actorType: 'human',
      approvedActionIds: ['OPT-1'],
      confirmedSensitive: true,
    });
    assert.equal(attempt.ok, false);
    if (!attempt.ok) {
      assert.equal(attempt.code, 'REQUIRED_ACTION_OMITTED');
      assert.equal(attempt.requiresRevision, true);
    }
  });

  await test('Edge case: AI self-approval blocked & cost limit exceeded blocked', async () => {
    const created = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-SEC-1',
      source: { system: 'OSIRIS', agentId: 'osiris-01', type: 'ai' },
      title: 'Over-budget AI Request',
      description: 'Exceeds global $50 cap',
      requestType: 'api_expenditure',
      approvalGate: 'G1',
      category: 'Billing',
      priority: 'high',
      risk: 'high',
      estimatedCost: { amount: 250, currency: 'USD' },
      expectedOutput: 'Budget approval',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const aiSelfApprove = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve',
      actor: 'osiris-01',
      actorType: 'ai',
      confirmedSensitive: true,
    });
    assert.equal(aiSelfApprove.ok, false);
    if (!aiSelfApprove.ok) {
      assert.equal(aiSelfApprove.code, 'FORBIDDEN_ACTOR');
    }

    const overCostApprove = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(overCostApprove.ok, false);
    if (!overCostApprove.ok) {
      assert.equal(overCostApprove.code, 'POLICY_BLOCKED');
    }
  });

  await test('Edge case: Missing connection in Live mode refuses silent simulation fallback', async () => {
    RequestService.setMode('live');
    liveSlateAdapter.updateConfig({ baseUrl: 'http://127.0.0.1:59999' });
    const created = RequestService.create({
      schemaVersion: 1,
      taskId: 'TASK-LIVE-1',
      source: { system: 'Slate AI', agentId: 'slate-ai-operator', type: 'ai' },
      title: 'Live Connectivity Failure Test',
      description: 'Verify no silent simulation fallback',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Test',
      priority: 'low',
      risk: 'low',
      estimatedCost: { amount: 0, currency: 'USD' },
      expectedOutput: 'Output',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const liveAttempt = await ApprovalService.executeControl({
      requestId: created.request.requestId,
      control: 'approve_and_run',
      actor: 'workspace-owner',
      actorType: 'human',
      confirmedSensitive: true,
    });
    assert.equal(liveAttempt.ok, false);
    if (!liveAttempt.ok) {
      assert.equal(liveAttempt.code, 'LIVE_CONNECTION_FAILED');
    }
    assert.equal(
      RequestService.getById(created.request.requestId)?.status,
      'pending_approval',
    );
    RequestService.setMode('simulation');
  });

  await test('Edge case: Search & filter queries return accurate slices', () => {
    const shopify = RequestService.list({ sourceSystem: 'Shopify Control' });
    assert.ok(shopify.every((r) => r.source.system === 'Shopify Control'));

    const searchXelime = RequestService.list({ search: 'XELIME' });
    assert.ok(searchXelime.some((r) => r.title.includes('XELIME')));
  });

  console.log('=== WORKSPACE APPROVALS TEST RESULTS ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.name}`);
  }
  console.log(`Total: ${results.length}/${results.length} passed.`);
}

void runTests().catch((err) => {
  console.error('TEST SUITE FAILED:', err);
  process.exit(1);
});

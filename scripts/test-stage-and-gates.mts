import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { staffCanCreateQuotation } from '../src/lib/requirements/workflow.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { checkStageMove, nextLifecycleStatus } from '../src/lib/order-workflow.ts'

// 1. Approval Gate: staffCanCreateQuotation
// Must refuse unless workflow stage is approved ('selection_approved' or 'quotation_rejected').
// The pure helper refuses null; the action skips the gate only for staff-created (NULL-stage) requirements.
assert.equal(staffCanCreateQuotation(null), false, 'null stage must be refused')
assert.equal(staffCanCreateQuotation(undefined), false, 'undefined stage must be refused')
assert.equal(staffCanCreateQuotation(''), false, 'empty stage must be refused')
assert.equal(staffCanCreateQuotation('draft'), false, 'draft must be refused')
assert.equal(staffCanCreateQuotation('submitted'), false, 'submitted must be refused')
assert.equal(staffCanCreateQuotation('changes_requested'), false, 'changes_requested must be refused')
assert.equal(staffCanCreateQuotation('admin_approved'), false, 'admin_approved must be refused')
assert.equal(staffCanCreateQuotation('client_confirmed'), false, 'client_confirmed must be refused')
assert.equal(staffCanCreateQuotation('selection_submitted'), false, 'selection_submitted must be refused')
assert.equal(staffCanCreateQuotation('selection_approved'), true, 'selection_approved must be allowed')
assert.equal(staffCanCreateQuotation('quotation_rejected'), true, 'quotation_rejected must be allowed for re-quoting')

// 2. Stage Move Rules: checkStageMove & nextLifecycleStatus
// In-place handoffs
assert.deepEqual(checkStageMove('created', 'created', 'sales'), { ok: true })
assert.deepEqual(checkStageMove('printing', 'printing', 'operations'), { ok: true })

// Single forward step progression
assert.equal(nextLifecycleStatus('created'), 'confirmed')
assert.deepEqual(checkStageMove('created', 'confirmed', 'sales'), { ok: true })
assert.equal(nextLifecycleStatus('confirmed'), 'procurement')
assert.deepEqual(checkStageMove('confirmed', 'procurement', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('procurement'), 'printing')
assert.deepEqual(checkStageMove('procurement', 'printing', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('printing'), 'quality_check')
assert.deepEqual(checkStageMove('printing', 'quality_check', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('quality_check'), 'ready_to_dispatch')
assert.deepEqual(checkStageMove('quality_check', 'ready_to_dispatch', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('ready_to_dispatch'), 'dispatched')
assert.deepEqual(checkStageMove('ready_to_dispatch', 'dispatched', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('dispatched'), 'delivered')
assert.deepEqual(checkStageMove('dispatched', 'delivered', 'operations'), { ok: true })
assert.equal(nextLifecycleStatus('delivered'), null)

// Forward skipping (> 1 step)
// Non-admin cannot skip stages even with reason
const nonAdminSkip = checkStageMove('created', 'procurement', 'sales', 'Urgent order')
assert.equal(nonAdminSkip.ok, false)
// Admin cannot skip without reason
const adminSkipNoReason = checkStageMove('created', 'procurement', 'admin', '')
assert.equal(adminSkipNoReason.ok, false)
// Admin can skip with reason
const adminSkipWithReason = checkStageMove('created', 'procurement', 'admin', 'Skipped manual confirmation per client agreement')
assert.deepEqual(adminSkipWithReason, { ok: true })

// Backward single step (rework / reversal)
// Moving back 1 step requires reason
const backNoReason = checkStageMove('printing', 'procurement', 'operations', '')
assert.equal(backNoReason.ok, false)
const backWithReason = checkStageMove('printing', 'procurement', 'operations', 'Defective blanks received from vendor')
assert.deepEqual(backWithReason, { ok: true })

// Backward > 1 step is forbidden
const backMulti = checkStageMove('printing', 'created', 'admin', 'Restart')
assert.equal(backMulti.ok, false)

// Cancellation
// Active order can be cancelled
assert.deepEqual(checkStageMove('procurement', 'cancelled', 'sales'), { ok: true })
assert.deepEqual(checkStageMove('created', 'cancelled', 'sales'), { ok: true })
// Delivered order cannot be cancelled
const deliveredCancel = checkStageMove('delivered', 'cancelled', 'admin')
assert.equal(deliveredCancel.ok, false)

// Reopening cancelled order
// Non-admin cannot reopen
assert.equal(checkStageMove('cancelled', 'created', 'sales', 'Reopen').ok, false)
// Admin without reason cannot reopen
assert.equal(checkStageMove('cancelled', 'created', 'admin', '').ok, false)
// Admin with reason can reopen to created
assert.deepEqual(checkStageMove('cancelled', 'created', 'admin', 'Client reinstated contract'), { ok: true })
// Reopening to non-created target is refused
assert.equal(checkStageMove('cancelled', 'procurement', 'admin', 'Reopen to procurement').ok, false)

// Reopening / moving delivered order
// Non-admin cannot move back from delivered
assert.equal(checkStageMove('delivered', 'dispatched', 'sales', 'Delivery rejected').ok, false)
// Admin without reason cannot move back
assert.equal(checkStageMove('delivered', 'dispatched', 'admin', '').ok, false)
// Admin with reason can move back to dispatched
assert.deepEqual(checkStageMove('delivered', 'dispatched', 'admin', 'Delivery address dispute in progress'), { ok: true })
// Admin cannot move back further than dispatched
assert.equal(checkStageMove('delivered', 'printing', 'admin', 'Redo print').ok, false)

console.log('stage and gates tests: all assertions passed')

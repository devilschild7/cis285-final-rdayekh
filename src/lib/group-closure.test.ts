import { rethrowGroupClosedError } from '@/trpc/routers/groups/expenses/group-closed-error'
import {
  createExpense,
  deleteExpense,
  getExpense,
  getGroupExpenses,
  GroupClosedError,
  setGroupClosed,
  updateExpense,
} from './api'
import { prisma } from './prisma'
import { ExpenseFormValues } from './schemas'

jest.mock('./prisma', () => ({
  prisma: {
    $disconnect: jest.fn(),
    $transaction: jest.fn(),
    activity: { create: jest.fn() },
    expense: {
      create: jest.fn(),
      delete: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    group: { findUnique: jest.fn(), update: jest.fn() },
    recurringExpenseLink: { findMany: jest.fn() },
  },
}))

jest.mock('./random', () => ({
  randomId: () => 'random-expense-id',
}))

const expenseValues = {
  expenseDate: new Date(Date.UTC(2025, 5, 12)),
  title: 'Dinner',
  category: 0,
  amount: 1200,
  paidBy: 'participant-1',
  paidFor: [{ participant: 'participant-1', shares: 1 }],
  splitMode: 'EVENLY',
  isReimbursement: false,
  documents: [],
  recurrenceRule: 'NONE',
  saveDefaultSplittingOptions: false,
} as ExpenseFormValues

const closedGroup = {
  id: 'group-1',
  isClosed: true,
  participants: [{ id: 'participant-1' }],
}

const openGroup = { ...closedGroup, isClosed: false }

describe('closed group expense handling', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(prisma.activity.create).mockResolvedValue({} as never)
    jest
      .mocked(prisma.expense.create)
      .mockResolvedValue({ id: 'expense-1' } as never)
    jest.mocked(prisma.expense.findMany).mockResolvedValue([] as never)
    jest
      .mocked(prisma.recurringExpenseLink.findMany)
      .mockResolvedValue([] as never)
  })

  it.each(['create', 'update', 'delete'])(
    'rejects expense %s before activity or expense writes when closed',
    async (operation) => {
      jest
        .mocked(prisma.group.findUnique)
        .mockResolvedValue(closedGroup as never)

      const request =
        operation === 'create'
          ? createExpense(expenseValues, 'group-1')
          : operation === 'update'
            ? updateExpense('group-1', 'expense-1', expenseValues)
            : deleteExpense('group-1', 'expense-1')

      await expect(request).rejects.toBeInstanceOf(GroupClosedError)
      expect(prisma.activity.create).not.toHaveBeenCalled()
      expect(prisma.expense.create).not.toHaveBeenCalled()
      expect(prisma.expense.update).not.toHaveBeenCalled()
      expect(prisma.expense.delete).not.toHaveBeenCalled()
    },
  )

  it('maps a closed-group error to PRECONDITION_FAILED', () => {
    let caught: unknown
    try {
      rethrowGroupClosedError(new GroupClosedError())
    } catch (error) {
      caught = error
    }

    expect(caught).toMatchObject({ code: 'PRECONDITION_FAILED' })
  })

  it('scopes expense lookups by both group and expense ID', async () => {
    jest.mocked(prisma.expense.findFirst).mockResolvedValue(null)

    await expect(
      getExpense('open-group', 'other-group-expense'),
    ).resolves.toBeNull()

    expect(prisma.expense.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'other-group-expense', groupId: 'open-group' },
      }),
    )
  })

  it('closes a group through the shared status writer', async () => {
    await setGroupClosed('group-1', true)

    expect(prisma.group.update).toHaveBeenCalledWith({
      where: { id: 'group-1' },
      data: { isClosed: true },
    })
  })

  it.each(['update', 'delete'])(
    'rejects a mismatched group ID before %s side effects',
    async (operation) => {
      jest.mocked(prisma.group.findUnique).mockResolvedValue(openGroup as never)
      jest.mocked(prisma.expense.findFirst).mockResolvedValue(null)

      const request =
        operation === 'update'
          ? updateExpense('wrong-group', 'expense-1', expenseValues)
          : deleteExpense('wrong-group', 'expense-1')

      await expect(request).rejects.toThrow('Invalid expense ID')
      expect(prisma.activity.create).not.toHaveBeenCalled()
      expect(prisma.expense.update).not.toHaveBeenCalled()
      expect(prisma.expense.delete).not.toHaveBeenCalled()
    },
  )

  it('reopens a group and permits normal expense operations again', async () => {
    jest.mocked(prisma.group.update).mockResolvedValue(openGroup as never)
    await setGroupClosed('group-1', false)
    jest.mocked(prisma.group.findUnique).mockResolvedValue(openGroup as never)
    jest.mocked(prisma.expense.findFirst).mockResolvedValue({
      id: 'expense-1',
      groupId: 'group-1',
      title: 'Dinner',
      expenseDate: expenseValues.expenseDate,
      recurrenceRule: 'NONE',
      paidFor: [],
      documents: [],
      recurringExpenseLink: null,
    } as never)
    jest
      .mocked(prisma.expense.update)
      .mockResolvedValue({ id: 'expense-1' } as never)
    jest
      .mocked(prisma.expense.delete)
      .mockResolvedValue({ id: 'expense-1' } as never)

    await createExpense(expenseValues, 'group-1')
    await updateExpense('group-1', 'expense-1', expenseValues)
    await deleteExpense('group-1', 'expense-1')

    expect(prisma.group.update).toHaveBeenCalledWith({
      where: { id: 'group-1' },
      data: { isClosed: false },
    })
    expect(prisma.expense.create).toHaveBeenCalled()
    expect(prisma.expense.update).toHaveBeenCalled()
    expect(prisma.expense.delete).toHaveBeenCalled()
  })

  it('does not materialize recurring expenses for closed groups', async () => {
    await getGroupExpenses('group-1')

    expect(prisma.recurringExpenseLink.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          currentFrameExpense: {
            is: { group: { is: { isClosed: false } } },
          },
        }),
      }),
    )
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})

import 'dotenv/config'
import { RecurrenceRule, SplitMode } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const groupId = 'final-demo'

const participants = [
  { id: 'final-demo-alex', name: 'Alex' },
  { id: 'final-demo-jamie', name: 'Jamie' },
  { id: 'final-demo-taylor', name: 'Taylor' },
]

const expenses = [
  {
    id: 'final-demo-dinner',
    title: 'Welcome dinner',
    amount: 12600,
    paidById: 'final-demo-alex',
    paidForIds: participants.map(({ id }) => id),
    expenseDate: new Date(Date.UTC(2025, 5, 12)),
  },
  {
    id: 'final-demo-groceries',
    title: 'Groceries',
    amount: 4800,
    paidById: 'final-demo-jamie',
    paidForIds: participants.map(({ id }) => id),
    expenseDate: new Date(Date.UTC(2025, 5, 13)),
  },
  {
    id: 'final-demo-museum',
    title: 'Museum tickets',
    amount: 7500,
    paidById: 'final-demo-taylor',
    paidForIds: ['final-demo-alex', 'final-demo-taylor'],
    expenseDate: new Date(Date.UTC(2025, 5, 14)),
  },
  {
    id: 'final-demo-coffee',
    title: 'Coffee',
    amount: 1800,
    paidById: 'final-demo-alex',
    paidForIds: participants.map(({ id }) => id),
    expenseDate: new Date(Date.UTC(2025, 5, 15)),
  },
]

async function main() {
  const group = await prisma.group.upsert({
    where: { id: groupId },
    create: { id: groupId, name: 'Final Project Demo' },
    update: {},
  })

  if (!group.isClosed) {
    for (const participant of participants) {
      await prisma.participant.upsert({
        where: { id: participant.id },
        create: { ...participant, groupId },
        update: { name: participant.name },
      })
    }

    for (const expense of expenses) {
      await prisma.expense.upsert({
        where: { id: expense.id },
        create: {
          id: expense.id,
          groupId,
          title: expense.title,
          amount: expense.amount,
          paidById: expense.paidById,
          expenseDate: expense.expenseDate,
          categoryId: 0,
          splitMode: SplitMode.EVENLY,
          recurrenceRule: RecurrenceRule.NONE,
          paidFor: {
            createMany: {
              data: expense.paidForIds.map((participantId) => ({
                participantId,
                shares: 1,
              })),
            },
          },
        },
        update: {
          title: expense.title,
          amount: expense.amount,
          paidById: expense.paidById,
          expenseDate: expense.expenseDate,
        },
      })

      for (const participantId of expense.paidForIds) {
        await prisma.expensePaidFor.upsert({
          where: {
            expenseId_participantId: {
              expenseId: expense.id,
              participantId,
            },
          },
          create: { expenseId: expense.id, participantId, shares: 1 },
          update: { shares: 1 },
        })
      }
    }
  }

  const [participantCount, expenseCount] = await Promise.all([
    prisma.participant.count({ where: { groupId } }),
    prisma.expense.count({ where: { groupId } }),
  ])
  console.log(
    `Demo group ${groupId} ready: ${participantCount} participants, ${expenseCount} expenses.`,
  )
}

main()
  .catch((error) => {
    console.error('Failed to seed the demo group:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

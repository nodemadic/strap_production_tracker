/**
 * Test script to verify completed straps are in the database
 * and being properly queried
 */

import { prisma } from './src/utils/prisma';

enum StrapStatus {
  Queued = 'Queued',
  InProgress = 'InProgress',
  Blocked = 'Blocked',
  Testing = 'Testing',
  Complete = 'Complete',
  Scrapped = 'Scrapped',
}

async function testCompletedStraps() {
  try {
    console.log('=== Testing Completed Straps Visibility ===\n');

    // 1. Count all straps by status
    console.log('1. Counting all straps by status:');
    const statusCounts = await prisma.strap.groupBy({
      by: ['status'],
      _count: {
        _all: true,
      },
    });

    statusCounts.forEach(({ status, _count }: any) => {
      console.log(`   ${status}: ${_count._all} straps`);
    });

    // 2. Get completed straps with details
    console.log('\n2. Fetching completed straps with workflow details:');
    const completedStraps = await prisma.strap.findMany({
      where: {
        status: StrapStatus.Complete,
      },
      include: {
        workflow: {
          select: {
            id: true,
            name: true,
            productLine: true,
            status: true,
          },
        },
        finishedStrap: true,
      },
      take: 10, // Just show first 10 for brevity
    });

    console.log(`   Found ${completedStraps.length} completed straps`);

    if (completedStraps.length > 0) {
      console.log('\n   Sample completed straps:');
      completedStraps.slice(0, 5).forEach((strap: any) => {
        console.log(`   - UID: ${strap.uid}`);
        console.log(`     Workflow: ${strap.workflow.name} (${strap.workflow.productLine})`);
        console.log(`     Workflow Status: ${strap.workflow.status}`);
        console.log(`     Size: ${strap.size || 'N/A'}`);
        console.log(`     Has FinishedStrap: ${strap.finishedStrap ? 'Yes' : 'No'}`);
        console.log(`     Updated: ${strap.updatedAt}`);
        console.log('');
      });
    }

    // 3. Count completed straps by product line
    console.log('3. Completed straps by product line:');
    const productLineCounts = await prisma.strap.groupBy({
      by: ['workflowId'],
      where: {
        status: StrapStatus.Complete,
      },
      _count: {
        _all: true,
      },
    });

    // Get workflow details for each group
    for (const group of productLineCounts) {
      const workflow = await prisma.workflow.findUnique({
        where: { id: group.workflowId },
        select: { name: true, productLine: true, status: true },
      });
      console.log(`   ${workflow?.productLine || 'Unknown'} - ${workflow?.name}: ${group._count._all} straps (Workflow Status: ${workflow?.status})`);
    }

    // 4. Count completed straps by size and product line
    console.log('\n4. Completed straps by size and product line:');
    const sizeProductLineCounts = await prisma.$queryRaw`
      SELECT
        w.product_line,
        s.size,
        COUNT(*) as count
      FROM straps s
      JOIN workflows w ON s.workflow_id = w.id
      WHERE s.status = 'Complete'
        AND w.status = 'Published'
      GROUP BY w.product_line, s.size
      ORDER BY w.product_line, s.size
    `;

    console.log('   Product Line | Size | Count');
    console.log('   -------------|------|-------');
    (sizeProductLineCounts as any[]).forEach(({ product_line, size, count }) => {
      console.log(`   ${product_line.padEnd(12)} | ${(size || 'N/A').padEnd(4)} | ${count}`);
    });

    // 5. Test the actual query used by getCompletedInventory
    console.log('\n5. Testing the production-metrics service query:');
    const testQuery = await prisma.strap.findMany({
      where: {
        status: 'Complete',
      },
      include: {
        workflow: true,
        finishedStrap: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      take: 5,
    });

    console.log(`   Query returned ${testQuery.length} completed straps`);

    // 6. Check for any data inconsistencies
    console.log('\n6. Checking for data inconsistencies:');

    // Check for completed straps without FinishedStrap entries
    const completedWithoutFinished = await prisma.strap.count({
      where: {
        status: StrapStatus.Complete,
        finishedStrap: null,
      },
    });
    console.log(`   Completed straps without FinishedStrap entries: ${completedWithoutFinished}`);

    // Check for FinishedStrap entries without Complete status
    const finishedWithoutComplete = await prisma.finishedStrap.count({
      where: {
        strap: {
          status: {
            not: StrapStatus.Complete,
          },
        },
      },
    });
    console.log(`   FinishedStrap entries without Complete status: ${finishedWithoutComplete}`);

    console.log('\n=== Test Complete ===');

  } catch (error) {
    console.error('Error during test:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testCompletedStraps();
import type { Prisma } from '@prisma/client';

export function classroomReview(group: number) {
  if (group === 2)
    return {
      strengths:
        'The B204 example connects one reservation rule to a specific acceptance test. The ownership of a booking is clear.',
      weaknesses:
        'The time boundary needs a precise definition. Can two groups book consecutive slots at 10:00?',
      overallComment:
        'Add a boundary test alongside the concurrent booking test and label both in the requirements table.',
    };
  if (group === 3)
    return {
      strengths: 'Separating a room from its reservations keeps the weekly calendar easy to query.',
      weaknesses:
        'A student may lose a booking race after spending time filling the form. The failure path should retain their filters.',
      overallComment:
        'Show the next available time in the same room and allow a single action to retry. How will a second retry avoid duplicate bookings?',
    };
  return {
    strengths:
      'Ranking study rooms by capacity before distance prevents a group of six from getting a four-seat room.',
    weaknesses:
      'A member can withdraw availability between the suggestion and the confirmation. The current workflow stops at the suggestion.',
    overallComment:
      'Please show the recheck at confirmation and an alternative when no shared time remains.',
  };
}

export async function enrichClassroom(
  tx: Prisma.TransactionClient,
  id: (label: string) => string,
  at: (days: number) => Date,
  proposal: string,
  review1: string,
  review2: string,
  pending: string,
) {
  const teacher = id('instructor');
  await tx.rebuttalReviewResponse.create({
    data: {
      rebuttalId: id('active-rebuttal'),
      reviewId: review2,
      submissionId: id(proposal),
      reviewCycle: 1,
      content:
        'The retry keeps the room and date. A unique request key returns the original confirmation if a network retry repeats the same booking.',
    },
  });
  await tx.discussionMessage.createMany({
    data: [
      {
        reviewId: review1,
        authorId: id('student1'),
        content:
          'Adjacent reservations are valid. We excluded the end time from the overlap check and added test B-03.',
      },
      {
        reviewId: review1,
        authorId: id('student4'),
        content:
          'That covers the boundary. Please also show what the second user sees when the same slot is taken.',
      },
      {
        reviewId: review2,
        authorId: id('student7'),
        content:
          'Could the alternative keep the original room filter? It would save students a second search.',
      },
      {
        reviewId: review2,
        authorId: id('student2'),
        content: 'Yes. We keep the filter and offer the first free time on the same day.',
      },
      {
        reviewId: null,
        authorId: teacher,
        content:
          'For the final report, include both the timeline of the competing requests and the message shown to the second student.',
      },
    ].map((item, i) => ({
      ...item,
      submissionId: id(proposal),
      reviewCycle: 1,
      createdAt: at(-0.7 + i / 10),
    })),
  });
  const assignment = id('classroom-conflict');
  await tx.reviewerAssignment.create({
    data: {
      id: assignment,
      submissionId: id(pending),
      submissionVersionId: id(pending + '-v1'),
      offeringId: id('active-offering'),
      rubricRevisionId: id('active-rubric-v1'),
      reviewCycle: 1,
      reviewerType: 'GROUP',
      reviewerGroupId: id('active-group-3'),
      status: 'COI_REQUESTED',
      aliasNumber: 2,
      assignedById: teacher,
      createdAt: at(-1.3),
    },
  });
  await tx.conflictOfInterestDeclaration.create({
    data: {
      assignmentId: assignment,
      declaredById: id('student7'),
      previousAssignmentStatus: 'ASSIGNED',
      reason:
        'I helped the authors build the availability calendar during an earlier workshop. Please assign another team.',
      createdAt: at(-0.8),
    },
  });
  for (const [key, version, published, feedback, comments] of [
    [
      'database-group-1-submission-2',
      2,
      false,
      'The partial index and retry test address the two main failure cases. Keep the rollback sequence in the final design notes.',
      [
        'Clearly states the one-open-trip rule.',
        'The partial index prevents a duplicate trip.',
        'Label both transaction boundaries.',
        'Add a failed return at a full dock.',
      ],
    ],
    [
      'database-group-2-submission-2',
      1,
      true,
      'The price snapshot makes the receipt reproducible. Explain how the pickup index performs at peak demand.',
      [
        'Well-defined order lifecycle.',
        'Immutable line prices preserve history.',
        'The receipt example is easy to follow.',
        'Add one high-load test.',
      ],
    ],
    [
      'active-group-2-submission-2',
      1,
      true,
      'The room planner explains capacity and availability well. Include more edge cases in the test matrix.',
      [
        'Good user stories.',
        'Clear schedule constraints.',
        'Useful room examples.',
        'Cover a last-minute withdrawal.',
      ],
    ],
    [
      'past-group-2-submission-2',
      1,
      true,
      'A concise occupancy model with a clear correction procedure.',
      [
        'Clear privacy goal.',
        'Correct count invariant.',
        'Readable state changes.',
        'Include a duplicate scan.',
      ],
    ],
  ] as const) {
    const cohort = key.split('-')[0]!;
    const rubricRevisionId = id(cohort + '-rubric-v1');
    const submissionId = id(key),
      submissionVersionId = id(key + '-v' + version);
    const gradeId = id(key + '-grade'),
      revisionId = id(key + '-score');
    const date = at(cohort === 'past' ? -252 : -1);
    if (cohort === 'database') {
      await tx.submission.update({
        where: { id: submissionId },
        data: { reviewsReleasedAt: at(-1.55) },
      });
      const remarks =
        version === 2
          ? [
              [
                'The partial unique index enforces the open-trip rule even under simultaneous requests.',
                'If the dock is full, does the bike stay assigned to the rider?',
                'Add a sequence showing the rollback when the destination dock is full.',
              ],
              [
                'The retry example preserves the first return time and avoids duplicate receipts.',
                'What happens if the phone loses its connection after a successful return?',
                'Show the same request key on the two attempts so that we can follow the retry.',
              ],
            ]
          : [
              [
                'An immutable price makes historical receipts reproducible.',
                'A refund needs its own record.',
                'Test a partial refund after a menu update.',
              ],
              [
                'The pickup index matches the main query.',
                'The lunch rush may cause queue contention.',
                'Include a test with two counters serving the same order.',
              ],
            ];
      for (const [i, [strengths, weaknesses, overallComment]] of remarks.entries()) {
        const reviewerGroup = i + 3;
        const assignmentId = id(key + '-assessment-' + i);
        const reviewId = id(key + '-peer-' + i);
        const data = { submissionId, submissionVersionId, rubricRevisionId, reviewCycle: 1 };
        await tx.reviewerAssignment.create({
          data: {
            ...data,
            id: assignmentId,
            offeringId: id('database-offering'),
            reviewerType: 'GROUP',
            reviewerGroupId: id('database-group-' + reviewerGroup),
            status: 'SUBMITTED',
            aliasNumber: i + 1,
            assignedById: teacher,
            createdAt: at(-1.88),
          },
        });
        await tx.review.create({
          data: { id: reviewId, assignmentId, ...data, createdAt: at(-1.83) },
        });
        const rev = await tx.reviewRevision.create({
          data: {
            reviewId,
            rubricRevisionId,
            revisionNumber: 1,
            strengths,
            weaknesses,
            overallComment,
            status: 'SUBMITTED',
            createdAt: at(-1.8),
            submittedAt: at(-1.7),
            submittedById: id('student' + (reviewerGroup * 3 - 2)),
          },
        });
        await tx.review.update({
          where: { id: reviewId },
          data: { submittedRevisionId: rev.id, releasedAt: at(-1.55) },
        });
      }
      const response =
        version === 2
          ? 'A failed return leaves the trip open. If the return succeeded but the connection failed, the second attempt reuses the same request key and retrieves the original receipt.'
          : 'We will add a separate refund record. A counter now checks the receipt revision before marking a meal collected.';
      const rebuttal = await tx.rebuttal.create({
        data: {
          submissionId,
          reviewCycle: 1,
          authorId: id(version === 2 ? 'student1' : 'student4'),
          generalResponse: response,
          status: 'FINALIZED',
          finalizedAt: at(-1.15),
          createdAt: at(-1.45),
        },
      });
      await tx.rebuttalSnapshot.create({
        data: {
          rebuttalId: rebuttal.id,
          revision: 0,
          generalResponse: response,
          responses: [],
          authorId: rebuttal.authorId,
          finalizedAt: at(-1.15),
        },
      });
      await tx.discussionMessage.createMany({
        data: [
          {
            submissionId,
            reviewId: id(key + '-peer-0'),
            reviewCycle: 1,
            authorId: id('student7'),
            content: remarks[0]![1]!,
            createdAt: at(-1.5),
          },
          {
            submissionId,
            reviewId: id(key + '-peer-0'),
            reviewCycle: 1,
            authorId: rebuttal.authorId,
            content:
              version === 2
                ? 'Yes. The move is atomic. A full dock keeps the trip open and shows the rider the nearest free dock.'
                : 'We will append an adjustment without rewriting receipt lines.',
            createdAt: at(-1.4),
          },
        ],
      });
      await tx.similarityCheck.create({
        data: {
          submissionVersionId,
          status: 'COMPLETED',
          percentage: version === 2 ? 8.7 : 11.4,
          resultDate: at(-1.3),
          submittedExternallyAt: at(-1.6),
          updatedById: teacher,
          notes:
            'Most matches are standard SQL declarations. The design and evaluation are original.',
        },
      });
    }
    await tx.grade.create({ data: { id: gradeId, submissionId } });
    if (!published) {
      const first = await tx.gradeRevision.create({
        data: {
          gradeId,
          submissionId,
          submissionVersionId,
          rubricRevisionId,
          revisionNumber: 1,
          graderId: teacher,
          calculatedOverall: 8,
          overall: 8,
          feedback:
            'Clear design. We will revisit the validation marks after checking the retry scenario in version 2.',
          scores: {
            create: comments.map((comment, i) => ({
              criterionId: id(cohort + '-criterion-' + (i + 1)),
              rubricRevisionId,
              score: 8,
              comment,
            })),
          },
        },
      });
      await tx.gradeRevision.update({
        where: { id: first.id },
        data: { status: 'PUBLISHED', publishedById: teacher, publishedAt: date },
      });
      await tx.grade.update({ where: { id: gradeId }, data: { publishedRevisionId: first.id } });
    }
    await tx.gradeRevision.create({
      data: {
        id: revisionId,
        gradeId,
        submissionId,
        submissionVersionId,
        rubricRevisionId,
        revisionNumber: published ? 1 : 2,
        correctionReason: published
          ? undefined
          : 'Second reading of the return retry test and the one-open-trip invariant in version 2.',
        graderId: teacher,
        feedback,
        calculatedOverall: 8.5,
        overall: 8.5,
        scores: {
          create: comments.map((comment, i) => ({
            criterionId: id(cohort + '-criterion-' + (i + 1)),
            rubricRevisionId,
            score: [9, 8, 9, 8][i]!,
            comment,
          })),
        },
      },
    });
    if (published)
      await tx.gradeRevision.update({
        where: { id: revisionId },
        data: { status: 'PUBLISHED', publishedById: teacher, publishedAt: date },
      });
    await tx.grade.update({
      where: { id: gradeId },
      data: published ? { publishedRevisionId: revisionId } : { draftRevisionId: revisionId },
    });
  }
  const checks = await tx.similarityCheck.findMany({ where: { status: { not: 'PENDING' } } });
  await tx.similarityCheckHistory.createMany({
    data: checks.map((c) => ({
      similarityCheckId: c.id,
      revision: c.revision,
      status: c.status,
      percentage: c.percentage,
      resultDate: c.resultDate,
      notes: c.notes,
      reason: c.reason,
      actorId: teacher,
    })),
  });
  for (const [recipient, type, title, body, targetUrl] of [
    [
      'instructor',
      'CONFLICT_DECLARED',
      'Replacement reviewer requested',
      'A reviewer for Library Study Planner has declared a conflict.',
      '/review-management',
    ],
    [
      'instructor',
      'GRADING_READY',
      'Bicycle Rental Ledger is ready for assessment',
      'Review the four criteria and publish the revised grade when ready.',
      '/grading/' + id('database-group-1-submission-2'),
    ],
    [
      'student10',
      'REVIEW_ASSIGNED',
      'Library Study Planner',
      'Your group has a draft. Check the proposed schedule and finish the review.',
      '/reviews/' + id(pending + '-assignment-4'),
    ],
    [
      'student1',
      'DISCUSSION_MESSAGE',
      'New question about room availability',
      'Reviewers asked how the design handles back-to-back bookings.',
      '/submissions/' + id(proposal),
    ],
    [
      'admin',
      'COURSE_CREATED',
      'Three courses are available',
      'Review this semester’s course catalog.',
      '/admin/courses',
    ],
  ] as const) {
    await tx.notification.create({
      data: {
        recipientId: id(recipient),
        type,
        title,
        body,
        targetUrl,
        deduplicationKey: 'demo:' + recipient + type,
      },
    });
  }
  for (const [who, action, entityType, entity] of [
    ['admin', 'COURSE_CREATED', 'Course', 'course'],
    ['instructor', 'OFFERING_CREATED', 'CourseOffering', 'active-offering'],
    ['student1', 'VERSION_UPLOADED', 'SubmissionVersion', proposal + '-v2'],
    ['student1', 'SUBMISSION_SUBMITTED', 'Submission', proposal],
    ['instructor', 'REVIEWS_RELEASED', 'Submission', proposal],
    ['student7', 'CONFLICT_DECLARED', 'ReviewerAssignment', 'classroom-conflict'],
    ['instructor', 'GRADE_DRAFT_SAVED', 'Grade', 'database-group-1-submission-2-grade'],
  ] as const) {
    await tx.auditLog.create({
      data: {
        actorId: id(who),
        action,
        entityType,
        entityId: id(entity),
        metadata: { classroom: true },
      },
    });
  }
}

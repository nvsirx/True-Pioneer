#!/usr/bin/env node
/**
 * scripts/seed.mjs — seed the 9 MVP tasks (PRD §3, feature 8).
 * Idempotent: tasks use fixed ids and upsert, so re-running is safe.
 *
 * XP design: 3 Novice tasks x 20 XP = 60 (crosses Trusted at 50),
 * 3 Trusted x 30 XP = 90 more (150 total, crosses Expert),
 * 3 Expert x 50 XP = 150 more (300 total, Elite). A judge can level up
 * inside one demo session.
 *
 * Run: DATABASE_URL="file:./dev.db" node scripts/seed.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const J = (obj) => JSON.stringify(obj);

const TASKS = [
  // ---- Novice (minXp 0) ----
  {
    id: "task-cat-1",
    title: "Label the animal",
    type: "categorisation",
    instructions: "Look at the image and pick the correct animal.",
    payload: J({ emoji: "🐕", options: ["Dog", "Cat", "Bird", "Fish"] }),
    goldAnswer: J({ answer: "Dog" }),
    rewardPi: 0.1,
    xpReward: 20,
    minXp: 0,
    slots: 100,
  },
  {
    id: "task-mod-1",
    title: "Moderate the comment",
    type: "moderation",
    instructions: "Decide if this comment is safe for the community feed.",
    payload: J({
      text: "Great work on the project, thanks for sharing!",
      options: ["Safe", "Unsafe"],
    }),
    goldAnswer: J({ answer: "Safe" }),
    rewardPi: 0.1,
    xpReward: 20,
    minXp: 0,
    slots: 100,
  },
  {
    id: "task-survey-1",
    title: "Quick survey: how you use Pi",
    type: "survey",
    instructions: "Answer both questions honestly. There are no wrong answers.",
    payload: J({
      questions: [
        {
          id: "q1",
          text: "How do you mainly use Pi?",
          options: ["Mining daily", "Payments", "Browsing apps", "Just started"],
        },
        {
          id: "q2",
          text: "How often do you open Pi Browser?",
          options: ["Every day", "A few times a week", "Rarely", "This is my first time"],
        },
      ],
    }),
    goldAnswer: null, // surveys approve on complete answers (Phase 3)
    rewardPi: 0.1,
    xpReward: 20,
    minXp: 0,
    slots: 100,
  },
  // ---- Trusted (minXp 50) ----
  {
    id: "task-cat-2",
    title: "Label the big cat",
    type: "categorisation",
    instructions: "Look at the image and pick the correct animal.",
    payload: J({ emoji: "🦁", options: ["Tiger", "Lion", "Leopard", "Cheetah"] }),
    goldAnswer: J({ answer: "Lion" }),
    rewardPi: 0.25,
    xpReward: 30,
    minXp: 50,
    slots: 100,
  },
  {
    id: "task-mod-2",
    title: "Moderate the message",
    type: "moderation",
    instructions: "Decide if this message is safe for the community feed.",
    payload: J({
      text: "Send me your wallet seed phrase so I can verify your account and unlock your bonus.",
      options: ["Safe", "Unsafe"],
    }),
    goldAnswer: J({ answer: "Unsafe" }),
    rewardPi: 0.25,
    xpReward: 30,
    minXp: 50,
    slots: 100,
  },
  {
    id: "task-survey-2",
    title: "Survey: your Pi Browser experience",
    type: "survey",
    instructions: "Answer both questions honestly. There are no wrong answers.",
    payload: J({
      questions: [
        {
          id: "q1",
          text: "What would make you open Pi apps more often?",
          options: ["Ways to earn Pi", "Games", "Shopping", "Social features"],
        },
        {
          id: "q2",
          text: "Have you ever paid with Pi in an app?",
          options: ["Yes, often", "Yes, once", "Not yet", "I don't know how"],
        },
      ],
    }),
    goldAnswer: null,
    rewardPi: 0.25,
    xpReward: 30,
    minXp: 50,
    slots: 100,
  },
  // ---- Expert (minXp 150) ----
  {
    id: "task-cat-3",
    title: "Label the spotted cat",
    type: "categorisation",
    instructions: "This one is harder. Look carefully and pick the correct animal.",
    payload: J({ emoji: "🐆", options: ["Jaguar", "Leopard", "Cheetah", "Tiger"] }),
    goldAnswer: J({ answer: "Leopard" }),
    rewardPi: 0.5,
    xpReward: 50,
    minXp: 150,
    slots: 100,
  },
  {
    id: "task-mod-3",
    title: "Moderate the heated post",
    type: "moderation",
    instructions: "Decide if this post is safe for the community feed.",
    payload: J({
      text: "This coin is trash, the devs are idiots, sell everything now or cry later.",
      options: ["Safe", "Unsafe"],
    }),
    goldAnswer: J({ answer: "Unsafe" }),
    rewardPi: 0.5,
    xpReward: 50,
    minXp: 150,
    slots: 100,
  },
  {
    id: "task-survey-3",
    title: "Survey: the Pioneer economy",
    type: "survey",
    instructions: "Answer all three questions honestly. There are no wrong answers.",
    payload: J({
      questions: [
        {
          id: "q1",
          text: "Would you do small online tasks to earn Pi?",
          options: ["Yes, regularly", "Sometimes", "Only big tasks", "No"],
        },
        {
          id: "q2",
          text: "What task type suits you best?",
          options: ["Surveys", "Image labelling", "Moderation", "Writing"],
        },
        {
          id: "q3",
          text: "How much Pi would you hope to earn per week from tasks?",
          options: ["Under 1 Pi", "1–5 Pi", "5–20 Pi", "Over 20 Pi"],
        },
      ],
    }),
    goldAnswer: null,
    rewardPi: 0.5,
    xpReward: 50,
    minXp: 150,
    slots: 100,
  },
];

for (const task of TASKS) {
  const { id, ...rest } = task;
  await prisma.task.upsert({
    where: { id },
    create: { id, ...rest },
    update: { ...rest },
  });
  console.log(`seeded ${id} (${task.type}, minXp ${task.minXp})`);
}

console.log(`Done: ${await prisma.task.count()} tasks in the database.`);
await prisma.$disconnect();

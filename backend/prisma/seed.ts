import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import * as bcrypt from "bcrypt";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  console.log("Seed: start\n");

  // Clean existing data in correct order (idempotent)
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.dailyStats.deleteMany();
  await prisma.faq.deleteMany();
  await prisma.session.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();
  console.log("Cleaned existing data");

  // --- 1. Create Admin user ---
  const passwordHash = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.create({
    data: {
      email: "admin@test.com",
      password: passwordHash,
      name: "Admin",
      role: "ADMIN",
    },
  });
  console.log(`User created: ${admin.email} (role: ${admin.role})`);

  // --- 2. Create 2 Clients ---
  const client1 = await prisma.client.create({
    data: {
      userId: admin.id,
      igAccountId: "mock_account_1",
      igUsername: "almaty_style",
      igAccessToken: "mock_encrypted_token_1",
      shopName: "Almaty Style",
      shopDescription:
        "Магазин женской одежды в Алматы. Бренды: Zara, H&M, Mango. Доставка по Казахстану.",
      shopContacts:
        "WhatsApp: +7 777 123 4567, Instagram: @almaty_style, Адрес: Алматы, ул. Абая 150",
      botEnabled: true,
      botName: "Айгуль",
      offHoursOnly: true,
      workdayStart: 9,
      workdayEnd: 21,
      plan: "PRO",
    },
  });
  console.log(`Client 1 created: @${client1.igUsername} (plan: ${client1.plan})`);

  const client2 = await prisma.client.create({
    data: {
      userId: admin.id,
      igAccountId: "mock_account_2",
      igUsername: "silk_road_shop",
      igAccessToken: "mock_encrypted_token_2",
      shopName: "Silk Road Shop",
      shopDescription:
        "Косметика и парфюмерия. Оригинальная продукция. Доставка по Алматы за 2 часа.",
      shopContacts:
        "WhatsApp: +7 777 987 6543, Instagram: @silk_road_shop, Адрес: Алматы, ТРЦ Mega Park",
      botEnabled: true,
      botName: "Дана",
      offHoursOnly: false,
      workdayStart: 10,
      workdayEnd: 20,
      plan: "STARTER",
    },
  });
  console.log(`Client 2 created: @${client2.igUsername} (plan: ${client2.plan})`);

  // --- 3. FAQ for client1 (clothing store) ---
  const faqsClient1 = [
    {
      clientId: client1.id,
      question: "Какие способы оплаты?",
      answer:
        "Принимаем наличные, Kaspi перевод и Kaspi QR. При доставке по Казахстану — предоплата 100%.",
      priority: 1,
      isActive: true,
    },
    {
      clientId: client1.id,
      question: "Сколько стоит доставка?",
      answer:
        "Доставка по Алматы — 500 тенге. По Казахстану — 1500 тенге через СДЭК. Бесплатно от 15 000 тг.",
      priority: 2,
      isActive: true,
    },
    {
      clientId: client1.id,
      question: "Как сделать возврат?",
      answer:
        "Возврат принимаем в течение 14 дней при сохранении бирки. Свяжитесь с менеджером для оформления.",
      priority: 3,
      isActive: true,
    },
    {
      clientId: client1.id,
      question: "Есть ли примерочная?",
      answer:
        "Да, у нас есть шоурум по адресу: ул. Абая 150, 2 этаж. Работаем с 10:00 до 20:00 без выходных.",
      priority: 4,
      isActive: true,
    },
    {
      clientId: client1.id,
      question: "Когда будет новая коллекция?",
      answer:
        "Новые поступления каждую пятницу! Подпишитесь на @almaty_style, чтобы не пропустить.",
      priority: 5,
      isActive: true,
    },
  ];

  for (const faq of faqsClient1) {
    await prisma.faq.create({ data: faq });
  }
  console.log(`FAQ for @${client1.igUsername}: ${faqsClient1.length} records`);

  // --- 4. FAQ for client2 (cosmetics store) ---
  const faqsClient2 = [
    {
      clientId: client2.id,
      question: "Какие способы оплаты?",
      answer:
        "Принимаем Kaspi перевод, Kaspi QR, наличные курьеру. Предоплата для доставки за пределы Алматы.",
      priority: 1,
      isActive: true,
    },
    {
      clientId: client2.id,
      question: "Сколько стоит доставка?",
      answer:
        "Доставка по Алматы — бесплатно от 10 000 тг (иначе 1 000 тг). По Казахстану — 1 500 тг.",
      priority: 2,
      isActive: true,
    },
    {
      clientId: client2.id,
      question: "Как сделать возврат?",
      answer:
        "Возврат косметики возможен только при заводском браке. Обратитесь к менеджеру с фото.",
      priority: 3,
      isActive: true,
    },
    {
      clientId: client2.id,
      question: "Есть ли примерочная?",
      answer:
        "У нас есть корнер в ТРЦ Mega Park, 1 этаж. Можете протестировать любой продукт перед покупкой!",
      priority: 4,
      isActive: true,
    },
    {
      clientId: client2.id,
      question: "Когда будет новая коллекция?",
      answer:
        "Новые бренды и продукты добавляем каждый месяц. Следите за обновлениями в @silk_road_shop!",
      priority: 5,
      isActive: true,
    },
  ];

  for (const faq of faqsClient2) {
    await prisma.faq.create({ data: faq });
  }
  console.log(`FAQ for @${client2.igUsername}: ${faqsClient2.length} records`);

  // --- 5. DailyStats for 30 days for both clients ---
  const now = new Date();
  let statsCount = 0;

  for (const client of [client1, client2]) {
    for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
      const date = new Date(now);
      date.setDate(date.getDate() - daysAgo);
      date.setHours(0, 0, 0, 0);

      const dayOfWeek = date.getDay(); // 0=Sun, 6=Sat
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      // Realistic data: more messages on weekdays, peak at night
      const baseMessages = isWeekend ? randomInt(5, 15) : randomInt(15, 50);

      const totalMessages =
        client.id === client1.id
          ? baseMessages
          : Math.floor(baseMessages * 0.7); // client2 less active

      const botMessages = Math.floor(totalMessages * randomFloat(0.7, 0.9));
      const humanMessages = totalMessages - botMessages;

      // Off-hours: ~60-80% on weekdays, ~40-60% on weekends
      const offHoursRatio = isWeekend
        ? randomFloat(0.4, 0.6)
        : randomFloat(0.6, 0.8);
      const offHoursMessages = Math.floor(totalMessages * offHoursRatio);
      const offHoursBotReplies = Math.floor(
        offHoursMessages * randomFloat(0.8, 0.95)
      );

      const handoffCount = randomInt(
        0,
        Math.max(1, Math.floor(totalMessages * 0.05))
      );
      const newConversations = randomInt(
        1,
        Math.max(2, Math.floor(totalMessages * 0.3))
      );
      const avgResponseMs = randomInt(800, 2500);
      const totalTokensUsed = botMessages * randomInt(80, 250);

      await prisma.dailyStats.create({
        data: {
          clientId: client.id,
          date,
          totalMessages,
          botMessages,
          humanMessages,
          offHoursMessages,
          offHoursBotReplies,
          handoffCount,
          newConversations,
          avgResponseMs,
          totalTokensUsed,
        },
      });
      statsCount++;
    }
  }
  console.log(`DailyStats created: ${statsCount} records (30 days x 2 clients)`);

  // --- 6. Conversations and Messages ---
  // 5 conversations for client1
  const client1Conversations: ConversationTemplate[] = [
    {
      clientId: client1.id,
      igUserId: "ig_user_1001",
      status: "RESOLVED",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Привет! Сколько стоит доставка по Алматы?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Здравствуйте! Доставка по Алматы — 500 тенге. При заказе от 15 000 тг — бесплатно!",
          isOffHours: true,
        },
        {
          role: "USER",
          content: "А за сколько доставите?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "При заказе до 15:00 — доставим в тот же день! После 15:00 — на следующий день до обеда.",
          isOffHours: true,
        },
        { role: "USER", content: "Спасибо!", isOffHours: true },
      ],
    },
    {
      clientId: client1.id,
      igUserId: "ig_user_1002",
      status: "OPEN",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Здравствуйте, у вас есть размер M этого платья?",
          isOffHours: false,
        },
        {
          role: "BOT",
          content:
            "Здравствуйте! Подскажите, пожалуйста, какое именно платье вас интересует? Можете прислать скриншот или название?",
          isOffHours: false,
        },
        {
          role: "USER",
          content: "Чёрное платье миди из последнего поста",
          isOffHours: false,
        },
      ],
    },
    {
      clientId: client1.id,
      igUserId: "ig_user_1003",
      status: "HANDED_OFF",
      handedOff: true,
      messages: [
        {
          role: "USER",
          content: "Я хочу вернуть товар, платье не подошло по размеру",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Я передаю ваш вопрос менеджеру. Он свяжется с вами в ближайшее время.",
          isOffHours: true,
        },
        {
          role: "HUMAN",
          content:
            "Добрый день! Конечно, оформим возврат. Напишите номер заказа, пожалуйста.",
          isOffHours: false,
        },
      ],
    },
    {
      clientId: client1.id,
      igUserId: "ig_user_1004",
      status: "RESOLVED",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Какие способы оплаты у вас?",
          isOffHours: false,
        },
        {
          role: "BOT",
          content:
            "Мы принимаем: Kaspi перевод, Kaspi QR, наличные курьеру. При доставке по Казахстану — предоплата 100%.",
          isOffHours: false,
        },
        {
          role: "USER",
          content: "Kaspi QR подойдёт, спасибо!",
          isOffHours: false,
        },
      ],
    },
    {
      clientId: client1.id,
      igUserId: "ig_user_1005",
      status: "OPEN",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Когда будет новое поступление?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Новые поступления каждую пятницу! Подпишитесь на @almaty_style, чтобы не пропустить.",
          isOffHours: true,
        },
        {
          role: "USER",
          content: "Уже подписана) жду!",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Отлично! Как только новинки появятся, вы увидите их первыми! Если нужна помощь — пишите в любое время!",
          isOffHours: true,
        },
      ],
    },
  ];

  // 5 conversations for client2
  const client2Conversations: ConversationTemplate[] = [
    {
      clientId: client2.id,
      igUserId: "ig_user_2001",
      status: "OPEN",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Подскажите, крем La Roche-Posay Effaclar есть в наличии?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Здравствуйте! Да, La Roche-Posay Effaclar есть в наличии. Какой объём вас интересует — 40мл или 75мл?",
          isOffHours: true,
        },
        {
          role: "USER",
          content: "40мл, сколько стоит?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "40мл стоит 8 500 тг. При заказе от 10 000 тг доставка по Алматы бесплатная! Оформляем?",
          isOffHours: true,
        },
      ],
    },
    {
      clientId: client2.id,
      igUserId: "ig_user_2002",
      status: "RESOLVED",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Продукция у вас оригинальная?",
          isOffHours: false,
        },
        {
          role: "BOT",
          content:
            "Да, 100% оригинал! Мы являемся официальным дистрибьютором. Все товары с сертификатами.",
          isOffHours: false,
        },
        {
          role: "USER",
          content: "Отлично, спасибо за информацию!",
          isOffHours: false,
        },
      ],
    },
    {
      clientId: client2.id,
      igUserId: "ig_user_2003",
      status: "HANDED_OFF",
      handedOff: true,
      messages: [
        {
          role: "USER",
          content:
            "Мне пришёл крем с повреждённой упаковкой, хочу вернуть деньги",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Мне очень жаль, что так произошло! Я передаю ваш вопрос менеджеру. Он свяжется с вами для оформления возврата.",
          isOffHours: true,
        },
        {
          role: "HUMAN",
          content:
            "Здравствуйте! Приносим извинения. Пришлите фото повреждений и номер заказа, мы оформим замену.",
          isOffHours: false,
        },
      ],
    },
    {
      clientId: client2.id,
      igUserId: "ig_user_2004",
      status: "OPEN",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Акции есть?",
          isOffHours: true,
        },
        {
          role: "BOT",
          content:
            "Да! При первом заказе — скидка 10% по промокоду HELLO10. Постоянным клиентам — накопительная скидка до 15%.",
          isOffHours: true,
        },
        {
          role: "USER",
          content: "Круто, закажу сегодня!",
          isOffHours: true,
        },
      ],
    },
    {
      clientId: client2.id,
      igUserId: "ig_user_2005",
      status: "RESOLVED",
      handedOff: false,
      messages: [
        {
          role: "USER",
          content: "Hi! Do you have CeraVe moisturizer?",
          isOffHours: false,
        },
        {
          role: "BOT",
          content:
            "Hi there! Yes, we have CeraVe moisturizing cream in stock. Would you like the 177ml or 340ml version?",
          isOffHours: false,
        },
        {
          role: "USER",
          content: "177ml please, how much?",
          isOffHours: false,
        },
        {
          role: "BOT",
          content:
            "The 177ml CeraVe moisturizing cream is 6 200 tenge. Free delivery in Almaty for orders over 10 000 tenge!",
          isOffHours: false,
        },
        {
          role: "USER",
          content: "Great, I will order. Thanks!",
          isOffHours: false,
        },
      ],
    },
  ];

  const allConversations = [...client1Conversations, ...client2Conversations];
  let conversationCount = 0;
  let messageCount = 0;

  for (const template of allConversations) {
    const hoursAgo = randomInt(1, 72);
    const conversationDate = new Date(
      now.getTime() - hoursAgo * 60 * 60 * 1000
    );

    const conversation = await prisma.conversation.create({
      data: {
        clientId: template.clientId,
        igUserId: template.igUserId,
        status: template.status,
        handedOff: template.handedOff,
        createdAt: conversationDate,
      },
    });
    conversationCount++;

    for (let i = 0; i < template.messages.length; i++) {
      const msg = template.messages[i];
      const msgDate = new Date(
        conversationDate.getTime() + i * 60 * 1000
      ); // each message 1 min apart

      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: msg.role,
          content: msg.content,
          isOffHours: msg.isOffHours,
          igMessageId:
            msg.role === "USER" ? `mid_${conversation.id}_${i}` : null,
          aiModel: msg.role === "BOT" ? "claude-haiku-4-5-20251001" : null,
          aiTokensUsed: msg.role === "BOT" ? randomInt(50, 200) : null,
          aiLatencyMs: msg.role === "BOT" ? randomInt(800, 2500) : null,
          createdAt: msgDate,
        },
      });
      messageCount++;
    }
  }
  console.log(`Conversations created: ${conversationCount}`);
  console.log(`Messages created: ${messageCount}`);

  // --- Summary ---
  console.log("\nSummary:");
  console.log(`  Users: 1`);
  console.log(`  Clients: 2`);
  console.log(`  FAQs: ${faqsClient1.length + faqsClient2.length}`);
  console.log(`  DailyStats: ${statsCount}`);
  console.log(`  Conversations: ${conversationCount}`);
  console.log(`  Messages: ${messageCount}`);
  console.log("\nSeed completed successfully!");
}

// --- Types ---
interface ConversationTemplate {
  clientId: string;
  igUserId: string;
  status: "OPEN" | "RESOLVED" | "HANDED_OFF";
  handedOff: boolean;
  messages: Array<{
    role: "USER" | "BOT" | "HUMAN";
    content: string;
    isOffHours: boolean;
  }>;
}

// --- Utilities ---
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

// --- Run ---
main()
  .catch((e: Error) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

// 種子腳本：建立初始管理員帳號
// 使用方式：npx ts-node prisma/seed.ts

const { PrismaClient } = require("@prisma/client");
const { createHash } = require("crypto");

const prisma = new PrismaClient();

async function main() {
  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const name = process.env.ADMIN_NAME || "管理員";

  const hashedPassword = createHash("sha256").update(password).digest("hex");

  const user = await prisma.user.upsert({
    where: { username },
    update: {},
    create: {
      username,
      password: hashedPassword,
      name,
      role: "ADMIN",
    },
  });

  console.log(`✅ 管理員帳號已建立/確認：${user.username} (${user.name})`);
  console.log(`   預設密碼：${password}`);
  console.log(`   請在正式環境中修改密碼！`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });

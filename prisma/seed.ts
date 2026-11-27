import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12; // 12 rounds: good balance of security vs. response time

async function main() {
  console.log("🌱 Seeding database...");

  // ─── Users ──────────────────────────────────────────────────────────────────
  // Test passwords: simple but documented. Never use these in production.
  const [admin, sales, customer] = await Promise.all([
    prisma.user.upsert({
      where: { email: "admin@virarorganics.test" },
      update: {},
      create: {
        name: "Admin User",
        email: "admin@virarorganics.test",
        phone: "9876543210",
        passwordHash: await bcrypt.hash("Admin@123", SALT_ROUNDS),
        role: "ADMIN",
      },
    }),
    prisma.user.upsert({
      where: { email: "sales@virarorganics.test" },
      update: {},
      create: {
        name: "Sales Executive",
        email: "sales@virarorganics.test",
        phone: "9876543211",
        passwordHash: await bcrypt.hash("Sales@123", SALT_ROUNDS),
        role: "SALES",
      },
    }),
    prisma.user.upsert({
      where: { email: "customer@virarorganics.test" },
      update: {},
      create: {
        name: "Test Customer",
        email: "customer@virarorganics.test",
        phone: "9876543212",
        passwordHash: await bcrypt.hash("Customer@123", SALT_ROUNDS),
        role: "CUSTOMER",
      },
    }),
  ]);
  console.log("✅ Users seeded");

  // ─── Categories ───────────────────────────────────────────────────────────────
  const [grains, spices, oils, dairy] = await Promise.all([
    prisma.category.upsert({
      where: { slug: "grains-pulses" },
      update: {},
      create: { name: "Grains & Pulses", slug: "grains-pulses" },
    }),
    prisma.category.upsert({
      where: { slug: "spices-herbs" },
      update: {},
      create: { name: "Spices & Herbs", slug: "spices-herbs" },
    }),
    prisma.category.upsert({
      where: { slug: "oils-ghee" },
      update: {},
      create: { name: "Oils & Ghee", slug: "oils-ghee" },
    }),
    prisma.category.upsert({
      where: { slug: "dairy-alternatives" },
      update: {},
      create: { name: "Dairy & Alternatives", slug: "dairy-alternatives" },
    }),
  ]);
  console.log("✅ Categories seeded");

  // ─── Products ─────────────────────────────────────────────────────────────────
  // Note: One product at stock=1 (for race condition demo) and one at stock=0
  const productsData = [
    // Grains & Pulses
    {
      name: "Organic Brown Rice",
      slug: "organic-brown-rice",
      description: "Hand-pounded organic brown rice from certified farms in Maharashtra. Rich in fibre and nutrients.",
      priceInPaise: 18000, // ₹180
      stock: 50,
      categoryId: grains.id,
      imageUrl: "https://images.unsplash.com/photo-1536304447766-da0ed4ce1b73?w=500",
    },
    {
      name: "Red Masoor Dal",
      slug: "red-masoor-dal",
      description: "Premium organic red lentils. Quick-cooking, high protein, pesticide-free.",
      priceInPaise: 14500, // ₹145
      stock: 35,
      categoryId: grains.id,
      imageUrl: "https://images.unsplash.com/photo-1546548970-71785318a17b?w=500",
    },
    {
      name: "Organic Wheat Flour (Atta)",
      slug: "organic-wheat-flour",
      description: "Stone-ground whole wheat flour from organic farms. No additives, no bleach.",
      priceInPaise: 9500, // ₹95
      stock: 80,
      categoryId: grains.id,
      imageUrl: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=500",
    },
    // Spices & Herbs
    {
      name: "Turmeric Powder",
      slug: "turmeric-powder",
      description: "Single-origin organic turmeric from Sangli, Maharashtra. High curcumin content.",
      priceInPaise: 7500, // ₹75
      stock: 1, // ← INTENTIONALLY LOW for race condition demo
      categoryId: spices.id,
      imageUrl: "https://images.unsplash.com/photo-1615485500704-8e990f9900f7?w=500",
    },
    {
      name: "Coriander Powder",
      slug: "coriander-powder",
      description: "Freshly ground organic coriander. Aromatic and flavourful.",
      priceInPaise: 6500, // ₹65
      stock: 0, // ← INTENTIONALLY OUT OF STOCK for demo
      categoryId: spices.id,
      imageUrl: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500",
      isActive: true, // still visible, but can't add to cart
    },
    {
      name: "Black Pepper Whole",
      slug: "black-pepper-whole",
      description: "Kerala Malabar organic black pepper. Bold aroma, pungent taste.",
      priceInPaise: 32000, // ₹320 for 250g
      stock: 15,
      categoryId: spices.id,
      imageUrl: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500",
    },
    {
      name: "Cumin Seeds",
      slug: "cumin-seeds",
      description: "Organic jeera from Rajasthan. Earthy, warm flavour — essential for Indian cooking.",
      priceInPaise: 11000, // ₹110
      stock: 25,
      categoryId: spices.id,
      imageUrl: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500",
    },
    // Oils & Ghee
    {
      name: "Cold-Pressed Coconut Oil",
      slug: "cold-pressed-coconut-oil",
      description: "Virgin cold-pressed coconut oil from organic Konkan coconuts. No refining or bleaching.",
      priceInPaise: 55000, // ₹550 for 500ml
      stock: 20,
      categoryId: oils.id,
      imageUrl: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500",
    },
    {
      name: "A2 Desi Ghee",
      slug: "a2-desi-ghee",
      description: "Bilona method A2 cow ghee from Gir cows. Handcrafted in small batches.",
      priceInPaise: 95000, // ₹950 for 500g
      stock: 10,
      categoryId: oils.id,
      imageUrl: "https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=500",
    },
    {
      name: "Groundnut Oil",
      slug: "groundnut-oil",
      description: "Cold-pressed organic peanut oil. High smoke point, traditional taste.",
      priceInPaise: 38000, // ₹380 for 1L
      stock: 30,
      categoryId: oils.id,
      imageUrl: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500",
    },
    // Dairy & Alternatives
    {
      name: "Organic Cow Milk Powder",
      slug: "organic-cow-milk-powder",
      description: "Full-cream spray-dried milk powder from grass-fed A2 cows. No additives.",
      priceInPaise: 72000, // ₹720 for 500g
      stock: 8,
      categoryId: dairy.id,
      imageUrl: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=500",
    },
    {
      name: "Coconut Sugar",
      slug: "coconut-sugar",
      description: "Low-GI organic coconut palm sugar. Natural caramel-like flavour, unrefined.",
      priceInPaise: 28000, // ₹280 for 500g
      stock: 22,
      categoryId: dairy.id,
      imageUrl: "https://images.unsplash.com/photo-1620574387735-3624d75b2dbc?w=500",
    },
  ];

  for (const product of productsData) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: {},
      create: { ...product, isActive: product.isActive ?? true },
    });
  }
  console.log("✅ Products seeded");

  // ─── Orders ──────────────────────────────────────────────────────────────────
  const brownRice = await prisma.product.findUnique({ where: { slug: "organic-brown-rice" } });
  const turmeric = await prisma.product.findUnique({ where: { slug: "turmeric-powder" } });
  const ghee = await prisma.product.findUnique({ where: { slug: "a2-desi-ghee" } });
  const coconutOil = await prisma.product.findUnique({ where: { slug: "cold-pressed-coconut-oil" } });

  if (brownRice && turmeric && ghee && coconutOil) {
    // Order 1: COD - DELIVERED
    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "DELIVERED",
        paymentMethod: "COD",
        paymentStatus: "PAID",
        totalAmountPaise: brownRice.priceInPaise * 2 + turmeric.priceInPaise,
        shippingName: "Test Customer",
        shippingPhone: "9876543212",
        shippingAddress: "12, Green Lane, Near Virar Station",
        shippingCity: "Virar",
        shippingPincode: "401303",
        stockRestored: false,
        orderItems: {
          create: [
            {
              productId: brownRice.id,
              nameSnapshot: brownRice.name,
              priceAtPurchase: brownRice.priceInPaise,
              quantity: 2,
            },
            {
              productId: turmeric.id,
              nameSnapshot: turmeric.name,
              priceAtPurchase: turmeric.priceInPaise,
              quantity: 1,
            },
          ],
        },
      },
    });

    // Order 2: Razorpay - SHIPPED
    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "SHIPPED",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        totalAmountPaise: ghee.priceInPaise,
        shippingName: "Test Customer",
        shippingPhone: "9876543212",
        shippingAddress: "12, Green Lane, Near Virar Station",
        shippingCity: "Virar",
        shippingPincode: "401303",
        razorpayOrderId: "order_seed_001",
        razorpayPaymentId: "pay_seed_001",
        stockRestored: false,
        orderItems: {
          create: [
            {
              productId: ghee.id,
              nameSnapshot: ghee.name,
              priceAtPurchase: ghee.priceInPaise,
              quantity: 1,
            },
          ],
        },
      },
    });

    // Order 3: COD - PENDING
    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "PENDING",
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        totalAmountPaise: coconutOil.priceInPaise * 2,
        shippingName: "Test Customer",
        shippingPhone: "9876543212",
        shippingAddress: "12, Green Lane, Near Virar Station",
        shippingCity: "Virar",
        shippingPincode: "401303",
        stockRestored: false,
        orderItems: {
          create: [
            {
              productId: coconutOil.id,
              nameSnapshot: coconutOil.name,
              priceAtPurchase: coconutOil.priceInPaise,
              quantity: 2,
            },
          ],
        },
      },
    });

    // Order 4: Razorpay - CANCELLED (stock restored)
    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "CANCELLED",
        paymentMethod: "RAZORPAY",
        paymentStatus: "FAILED",
        totalAmountPaise: brownRice.priceInPaise,
        shippingName: "Test Customer",
        shippingPhone: "9876543212",
        shippingAddress: "12, Green Lane, Near Virar Station",
        shippingCity: "Virar",
        shippingPincode: "401303",
        razorpayOrderId: "order_seed_002",
        stockRestored: true, // already restored
        orderItems: {
          create: [
            {
              productId: brownRice.id,
              nameSnapshot: brownRice.name,
              priceAtPurchase: brownRice.priceInPaise,
              quantity: 1,
            },
          ],
        },
      },
    });

    console.log("✅ Orders seeded");
  }

  // ─── Leads ──────────────────────────────────────────────────────────────────
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);

  const leadsData = [
    {
      name: "Priya Sharma",
      phone: "9988776655",
      email: "priya@example.com",
      productName: "A2 Desi Ghee",
      quantity: 10,
      message: "Need 10 kg for a wedding. Can you offer bulk pricing?",
      status: "NEW" as const,
      followUpDate: today, // today's follow-up
    },
    {
      name: "Rahul Verma",
      phone: "9977665544",
      email: "rahul@example.com",
      productName: "Organic Brown Rice",
      quantity: 50,
      message: "Monthly bulk order for restaurant. Need pricing for 50kg.",
      status: "CONTACTED" as const,
      followUpDate: today, // another today follow-up (for widget demo)
    },
    {
      name: "Anjali Patil",
      phone: "9966554433",
      email: null,
      productName: "Cold-Pressed Coconut Oil",
      quantity: 5,
      message: "Want to try before placing a large order.",
      status: "CONVERTED" as const,
      followUpDate: null,
    },
    {
      name: "Mohammed Sheikh",
      phone: "9955443322",
      email: "mohd@example.com",
      productName: "Turmeric Powder",
      quantity: 20,
      message: "Looking for organic turmeric for a spice shop.",
      status: "LOST" as const,
      followUpDate: null,
    },
    {
      name: "Sunita Nair",
      phone: "9944332211",
      email: "sunita@example.com",
      productName: "Coconut Sugar",
      quantity: 15,
      message: "For a bakery. Need sugar that is low GI. Do you have certificates?",
      status: "NEW" as const,
      followUpDate: yesterday, // overdue follow-up (highlighted in dashboard)
    },
    {
      name: "Deepak Joshi",
      phone: "9933221100",
      email: null,
      productName: "Groundnut Oil",
      quantity: 30,
      message: "Hotel enquiry for bulk groundnut oil.",
      status: "CONTACTED" as const,
      followUpDate: tomorrow,
    },
  ];

  for (const lead of leadsData) {
    await prisma.lead.create({
      data: {
        name: lead.name,
        phone: lead.phone,
        email: lead.email ?? undefined,
        productName: lead.productName,
        quantity: lead.quantity,
        message: lead.message,
        status: lead.status,
        followUpDate: lead.followUpDate,
        assignedToId: lead.status !== "LOST" ? sales.id : undefined,
      },
    });
  }

  // Add a note to the first lead
  const firstLead = await prisma.lead.findFirst({ where: { status: "CONTACTED" } });
  if (firstLead) {
    await prisma.leadNote.create({
      data: {
        leadId: firstLead.id,
        authorId: sales.id,
        note: "Called customer. Very interested. Needs invoice template for restaurant GST.",
      },
    });
  }

  console.log("✅ Leads seeded");
  console.log("\n🎉 Seeding complete!\n");
  console.log("Test logins:");
  console.log("  ADMIN:    admin@virarorganics.test    / Admin@123");
  console.log("  SALES:    sales@virarorganics.test    / Sales@123");
  console.log("  CUSTOMER: customer@virarorganics.test / Customer@123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

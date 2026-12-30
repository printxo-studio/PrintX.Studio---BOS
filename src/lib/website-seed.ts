import { db } from '@/lib/db';

const DEFAULT_CATEGORIES = [
  {
    name: 'Desk & Office',
    slug: 'desk-and-office',
    description: 'Precision-crafted ergonomic cable managers, phone docks, headphone stands, and modular organizers.',
    imageUrl: 'https://images.unsplash.com/photo-1593062096033-9a26b09da705?auto=format&fit=crop&w=800&q=80',
    displayOrder: 1,
    isActive: true,
    seoTitle: 'Desk & Office 3D Prints | PrintX Studio',
    seoDescription: 'Ergonomic 3D printed desk accessories, stands, and organizers.',
  },
  {
    name: 'Home & Decor',
    slug: 'home-and-decor',
    description: 'Parametric planters, Voronoi lamps, geometric vases, and modern architectural accents.',
    imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80',
    displayOrder: 2,
    isActive: true,
    seoTitle: 'Home & Decor 3D Prints | PrintX Studio',
    seoDescription: 'Modern 3D printed lamps, planters, and architectural home decor.',
  },
  {
    name: 'Gaming & Cosplay',
    slug: 'gaming-and-cosplay',
    description: 'Custom controller grips, artisan keycaps, cosplay armor pieces, dice towers, and headset mounts.',
    imageUrl: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80',
    displayOrder: 3,
    isActive: true,
    seoTitle: 'Gaming & Cosplay 3D Prints | PrintX Studio',
    seoDescription: '3D printed controller stands, props, and gaming gear.',
  },
  {
    name: 'Miniatures & Art',
    slug: 'miniatures-and-art',
    description: 'Ultra-high resolution 8K resin printed tabletop figurines, tabletop terrain, and collector statues.',
    imageUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80',
    displayOrder: 4,
    isActive: true,
    seoTitle: 'Miniatures & Art 3D Prints | PrintX Studio',
    seoDescription: 'High-detail 8K resin miniatures and collector sculptures.',
  },
  {
    name: 'Engineering & Parts',
    slug: 'engineering-and-parts',
    description: 'High-strength functional brackets, robotic gears, replacement automotive clips, and drone chassis.',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=800&q=80',
    displayOrder: 5,
    isActive: true,
    seoTitle: 'Engineering & Functional Parts | PrintX Studio',
    seoDescription: 'Functional brackets, mechanical prototypes, and custom industrial parts.',
  },
];

const DEFAULT_COLORS = [
  { name: 'Matte Black', code: 'MATTE-BLACK', hexCode: '#171617', isMulticolour: false, displayOrder: 1 },
  { name: 'Signal White', code: 'SIGNAL-WHITE', hexCode: '#F5F5F5', isMulticolour: false, displayOrder: 2 },
  { name: 'Studio Crimson', code: 'STUDIO-CRIMSON', hexCode: '#DC143C', isMulticolour: false, displayOrder: 3 },
  { name: 'Anthracite Grey', code: 'ANTHRACITE-GREY', hexCode: '#4B5563', isMulticolour: false, displayOrder: 4 },
  { name: 'Cobalt Blue', code: 'COBALT-BLUE', hexCode: '#2563EB', isMulticolour: false, displayOrder: 5 },
  {
    name: 'Crimson & Obsidian Duo',
    code: 'MULTI-CRIMSON-BLACK',
    hexCode: '#DC143C',
    isMulticolour: true,
    multicolourHexes: ['#DC143C', '#171617'],
    displayOrder: 6,
  },
];

let bootstrapped = false;

export async function ensureWebsiteDefaults() {
  if (bootstrapped) return;
  try {
    const catCount = await db.category.count();
    if (catCount === 0) {
      for (const cat of DEFAULT_CATEGORIES) {
        await db.category.upsert({
          where: { slug: cat.slug },
          update: {},
          create: cat,
        });
      }
    }

    // Link existing products without categoryId to matching Category
    const categories = await db.category.findMany();
    const unlinkedProducts = await db.product.findMany({ where: { categoryId: null } });
    for (const prod of unlinkedProducts) {
      const catName = (prod.category || '').toLowerCase();
      const matched = categories.find(
        (c) =>
          c.name.toLowerCase() === catName ||
          c.slug === catName ||
          (catName && c.name.toLowerCase().includes(catName.split(' ')[0]))
      );
      if (matched) {
        await db.product.update({
          where: { id: prod.id },
          data: { categoryId: matched.id },
        });
      }
    }

    const matCount = await db.websiteMaterial.count();
    if (matCount === 0) {
      // Seed directly from BOS Material table so we never invent unsupported materials
      const bosMaterials = await db.material.findMany({ orderBy: { createdAt: 'asc' } });
      let idx = 1;
      for (const m of bosMaterials) {
        await db.websiteMaterial.upsert({
          where: { code: m.code },
          update: {},
          create: {
            code: m.code,
            name: m.name,
            description: m.notes || `${m.name} (${m.code}) industrial additive filament`,
            properties: {
              densityGPerCm3: m.densityGPerCm3,
              defaultPrintTemp: m.defaultPrintTemp,
              defaultBedTemp: m.defaultBedTemp,
            },
            additionalCharge: m.code === 'PA-CF' ? 350 : m.code === 'TPU' ? 150 : m.code === 'ABS' ? 100 : 0,
            priceMultiplier: m.code === 'PA-CF' ? 1.4 : m.code === 'TPU' ? 1.2 : 1.0,
            supportsMulticolour: m.code === 'PLA' || m.code === 'PETG',
            isAvailable: true,
            displayOrder: idx++,
            isActive: true,
          },
        });
      }
    }

    const colorCount = await db.websiteColor.count();
    if (colorCount === 0) {
      // Also inspect FilamentSpool colors
      const spools = await db.filamentSpool.findMany({
        select: { material: true, color: true, colorHex: true },
      });
      for (const c of DEFAULT_COLORS) {
        await db.websiteColor.upsert({
          where: { code: c.code },
          update: {},
          create: c as any,
        });
      }
      for (const sp of spools) {
        const code = sp.color.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
        await db.websiteColor.upsert({
          where: { code },
          update: {},
          create: {
            name: sp.color,
            code,
            hexCode: sp.colorHex || '#171617',
            isMulticolour: false,
            isActive: true,
            displayOrder: 10,
          },
        });
      }

      // Link valid material-color combinations
      const allMats = await db.websiteMaterial.findMany();
      const allCols = await db.websiteColor.findMany();
      for (const mat of allMats) {
        for (const col of allCols) {
          if (col.isMulticolour && !mat.supportsMulticolour) continue;
          await db.websiteColorMaterial.upsert({
            where: { materialId_colorId: { materialId: mat.id, colorId: col.id } },
            update: {},
            create: {
              materialId: mat.id,
              colorId: col.id,
              isAvailable: true,
              additionalCharge: col.isMulticolour ? 150 : 0,
            },
          });
        }
      }
    }

    bootstrapped = true;
  } catch (err) {
    console.warn('Website defaults bootstrap warning:', err);
  }
}

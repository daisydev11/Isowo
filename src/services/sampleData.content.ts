import type { CustomerInput } from './customers.service'
import type { ProductInput } from './products.service'
import type { StaffInput } from './staff.service'

const variant = (name: string, options: Record<string, string>, stock: number) => ({ name, options, stock })

/** Twelve invented items: products with and without variants, plus services. */
export const SAMPLE_PRODUCTS: ProductInput[] = [
  { name: 'Ankara Wrap Dress', type: 'product', category: 'Dresses', sku: 'DR-ANK', costPrice: 14000, sellingPrice: 26500, reorderLevel: 3,
    variants: [variant('S / Teal', { Size: 'S', Colour: 'Teal' }, 6), variant('M / Teal', { Size: 'M', Colour: 'Teal' }, 2), variant('L / Coral', { Size: 'L', Colour: 'Coral' }, 0)] },
  { name: 'Linen Two-Piece Set', type: 'product', category: 'Sets', sku: 'ST-LIN', costPrice: 18500, sellingPrice: 34000, reorderLevel: 2,
    variants: [variant('M / Sand', { Size: 'M', Colour: 'Sand' }, 5), variant('L / Olive', { Size: 'L', Colour: 'Olive' }, 4)] },
  { name: 'Adire Kimono', type: 'product', category: 'Outerwear', sku: 'OW-ADR', costPrice: 9500, sellingPrice: 19000, quantity: 14, reorderLevel: 4 },
  { name: 'Leather Slide Sandals', type: 'product', category: 'Footwear', sku: 'FW-SLD', costPrice: 7200, sellingPrice: 15500, reorderLevel: 3,
    variants: [variant('38', { Size: '38' }, 3), variant('40', { Size: '40' }, 7), variant('42', { Size: '42' }, 1)] },
  { name: 'Beaded Clutch Bag', type: 'product', category: 'Accessories', sku: 'AC-CLT', costPrice: 5400, sellingPrice: 12000, quantity: 9, reorderLevel: 3 },
  { name: 'Silk Head Scarf', type: 'product', category: 'Accessories', sku: 'AC-SCF', costPrice: 2100, sellingPrice: 5500, quantity: 22, reorderLevel: 6 },
  { name: 'Brass Hoop Earrings', type: 'product', category: 'Jewellery', sku: 'JW-HOP', costPrice: 1800, sellingPrice: 4800, quantity: 4, reorderLevel: 5 },
  { name: 'Cotton Lounge Shorts', type: 'product', category: 'Casual', sku: 'CS-SHT', costPrice: 3900, sellingPrice: 8500, quantity: 0, reorderLevel: 4 },
  { name: 'Shea Body Butter 250g', type: 'product', category: 'Care', sku: 'CR-SHB', costPrice: 2600, sellingPrice: 6000, quantity: 18, reorderLevel: 5 },
  { name: 'Hemming and Alterations', type: 'service', category: 'Tailoring', costPrice: 800, sellingPrice: 3500 },
  { name: 'Made-to-Measure Fitting', type: 'service', category: 'Tailoring', costPrice: 2500, sellingPrice: 12000 },
  { name: 'Gift Wrapping', type: 'service', category: 'Extras', costPrice: 300, sellingPrice: 1500 },
]

export const SAMPLE_CUSTOMERS: CustomerInput[] = [
  { name: 'Ifeoma Nwachukwu', phone: '+234 803 555 0142', address: '14 Palm Grove Close, Ikeja', tag: 'Regular' },
  { name: 'Babajide Oyelaran', phone: '+234 806 555 0177', email: 'jide.oyelaran@example.com', tag: 'Wholesale' },
  { name: 'Halima Sadiq', phone: '+234 809 555 0120', address: '7 Crescent Road, Wuse 2' },
  { name: 'Tamuno Briggs', phone: '+234 802 555 0166', tag: 'Regular' },
  { name: 'Yetunde Afolabi', phone: '+234 805 555 0191', email: 'yetunde.a@example.com' },
  { name: 'Chidera Okonkwo', phone: '+234 807 555 0135' },
  { name: 'Mariam Lawal', phone: '+234 808 555 0158', address: '22 Harbour View, Lekki', tag: 'VIP' },
  { name: 'Emeka Anozie', phone: '+234 801 555 0113' },
]

export const SAMPLE_STAFF: StaffInput[] = [
  { fullName: 'Folasade Akintola', email: 'folasade@example.com', phone: '+234 803 555 0201', role: 'manager', accountStatus: 'active', monthlySalary: 180000, commissionRate: 1, transportAllowance: 20000 },
  { fullName: 'Kelechi Umeh', email: 'kelechi@example.com', phone: '+234 806 555 0202', role: 'cashier', accountStatus: 'active', monthlySalary: 95000, commissionRate: 2, transportAllowance: 15000 },
  { fullName: 'Zainab Bello', email: 'zainab@example.com', phone: '+234 809 555 0203', role: 'staff', accountStatus: 'invite_pending', monthlySalary: 80000, commissionRate: 2, transportAllowance: 15000 },
  { fullName: 'Dapo Ogunleye', email: 'dapo@example.com', role: 'staff', accountStatus: 'contract_pending', monthlySalary: 80000, commissionRate: 0, transportAllowance: 10000 },
]

export const SAMPLE_EXPENSES: { description: string; category: string; amount: number; daysAgo: number; method: 'cash' | 'transfer' | 'card' }[] = [
  { description: 'Shop rent, monthly', category: 'Rent', amount: 150000, daysAgo: 27, method: 'transfer' },
  { description: 'Generator diesel', category: 'Fuel and power', amount: 38000, daysAgo: 22, method: 'cash' },
  { description: 'Packaging bags and tags', category: 'Supplies', amount: 21500, daysAgo: 18, method: 'card' },
  { description: 'Delivery rider, week 2', category: 'Transport', amount: 16000, daysAgo: 15, method: 'cash' },
  { description: 'Sewing machine servicing', category: 'Repairs', amount: 12000, daysAgo: 11, method: 'transfer' },
  { description: 'Electricity top-up', category: 'Fuel and power', amount: 25000, daysAgo: 8, method: 'transfer' },
  { description: 'Delivery rider, week 4', category: 'Transport', amount: 17500, daysAgo: 4, method: 'cash' },
  { description: 'Cleaning supplies', category: 'Supplies', amount: 6800, daysAgo: 1, method: 'cash' },
]

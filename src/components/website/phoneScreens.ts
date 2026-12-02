export interface PhoneScreen {
  id: string
  location: string
  greeting: string
  sales: string
  salesNote: string
  tiles: [{ label: string; value: string }, { label: string; value: string }]
  lines: { label: string; amount: string }[]
  chips: [{ icon: 'check' | 'bell' | 'alert' | 'cash' | 'clock'; title: string; detail: string }, { icon: 'check' | 'bell' | 'alert' | 'cash' | 'clock'; title: string; detail: string }]
}

/** Five invented businesses the hero phone cycles through. */
export const PHONE_SCREENS: PhoneScreen[] = [
  {
    id: 'salon', location: 'Yaba salon', greeting: 'Good evening, Morenike', sales: '₦92,400', salesNote: '16 sales · 12 customers',
    tiles: [{ label: 'Bookings', value: '8 today' }, { label: 'Commission due', value: '₦21,300' }],
    lines: [{ label: 'Knotless braids · Dami', amount: '₦28,000' }, { label: 'Gel manicure · Uju', amount: '₦9,500' }, { label: 'Edge control x2', amount: '₦5,000' }],
    chips: [{ icon: 'check', title: 'Booking confirmed', detail: 'Sade · Friday 11:30' }, { icon: 'bell', title: 'Reminder sent', detail: 'Appointment at 3:15 pm' }],
  },
  {
    id: 'shop', location: 'Surulere store', greeting: 'Good morning, Obinna', sales: '₦148,750', salesNote: '41 sales · 33 customers',
    tiles: [{ label: 'Low stock', value: '6 items' }, { label: 'Owed to you', value: '₦36,200' }],
    lines: [{ label: 'Rice 5kg x2', amount: '₦19,000' }, { label: 'Cooking oil 3L', amount: '₦8,400' }, { label: 'Sugar 1kg x4', amount: '₦6,800' }],
    chips: [{ icon: 'alert', title: 'Low stock alert', detail: 'Tomato paste · 4 left' }, { icon: 'cash', title: 'Payment received', detail: 'Mrs Ade · ₦12,000' }],
  },
  {
    id: 'boutique', location: 'Wuse boutique', greeting: 'Good afternoon, Zara', sales: '₦214,000', salesNote: '9 sales · 9 customers',
    tiles: [{ label: 'Top size', value: 'M · 5 sold' }, { label: 'On promo', value: '12 items' }],
    lines: [{ label: 'Wrap dress · M / Teal', amount: '₦26,500' }, { label: 'Linen set · L', amount: '₦34,000' }, { label: 'Head scarf x2', amount: '₦11,000' }],
    chips: [{ icon: 'alert', title: 'Variant sold out', detail: 'Slides · size 38' }, { icon: 'check', title: 'Promo applied', detail: '10% off · month-end' }],
  },
  {
    id: 'kitchen', location: 'GRA kitchen', greeting: 'Good evening, Tunde', sales: '₦305,600', salesNote: '58 sales · 47 customers',
    tiles: [{ label: 'On shift', value: '6 staff' }, { label: 'Open tabs', value: '4' }],
    lines: [{ label: 'Jollof and chicken x3', amount: '₦16,500' }, { label: 'Pepper soup', amount: '₦6,000' }, { label: 'Chapman x4', amount: '₦8,000' }],
    chips: [{ icon: 'clock', title: 'Clocked in', detail: 'Efe · 7:58 am' }, { icon: 'check', title: 'Shift closed', detail: 'Cash gap ₦0' }],
  },
  {
    id: 'pharmacy', location: 'Ring Road pharmacy', greeting: 'Good morning, Bisi', sales: '₦127,900', salesNote: '37 sales · 31 customers',
    tiles: [{ label: 'Expiring soon', value: '3 batches' }, { label: 'Orders in', value: '2 today' }],
    lines: [{ label: 'Vitamin C 1000mg', amount: '₦4,500' }, { label: 'Malaria test kit x2', amount: '₦3,000' }, { label: 'Hand sanitiser', amount: '₦2,200' }],
    chips: [{ icon: 'check', title: 'Delivery received', detail: '14 lines checked in' }, { icon: 'bell', title: 'Stock count due', detail: 'Shelf B · today' }],
  },
]

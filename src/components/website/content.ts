/**
 * All website wording lives here so the owner can review it in one place.
 * TODO(owner): product promises (offline use, records never deleted, set-up time)
 * must be confirmed before launch. Anything not yet confirmed is worded as a plan.
 */
export const NAV_LINKS = [
  { label: 'How it works', target: 'how' },
  { label: 'Industries', target: 'industries' },
  { label: 'Pricing', target: 'pricing' },
  { label: 'FAQ', target: 'faq' },
]

export const HERO = {
  eyebrow: 'For businesses',
  titleLines: ['Your whole business,', 'in your pocket.'],
  lead: 'Sales, stock, customers, staff and bookings in a single app made for small businesses. Begin on the free plan and add only the tools you need.',
  primary: 'Start free, no card',
  secondary: 'See how it works',
  points: ['Free plan for good', 'Ready in minutes', 'Your records stay yours'],
}

export const WHY = {
  eyebrow: 'Why owners switch',
  title: "What a paper ledger can't tell you.",
  cards: [
    {
      rows: [{ label: 'Mrs Okafor', pill: '₦8,500 due' }, { label: 'Deji Stores', pill: 'Paid' }],
      title: 'Never lose track of a debt',
      text: 'Each sale on credit sits in a single list with the amount and the date it falls due. A gentle reminder is one tap from there.',
    },
    {
      rows: [{ label: 'Milo 500g', pill: 'Out of stock' }, { label: 'Spaghetti carton', pill: 'Low' }],
      title: 'See every shelf without counting',
      text: 'Each sale takes the item off your stock for you. You get a warning before anything runs out, and counts that show what went missing.',
    },
    {
      rows: [{ label: 'Ada · clocked in 7:54', pill: 'On shift' }, { label: 'End-of-day cash gap', pill: '₦0' }],
      title: 'Keep watch from anywhere',
      text: "Today's takings, who showed up and what is in the till, on your phone wherever you happen to be.",
    },
  ],
}

export const HOW = {
  eyebrow: 'How it works',
  title: 'Selling by this afternoon.',
  steps: [
    { title: 'Sign up with your email', text: 'A name, a business and a password. That is all we ask for, and no card.' },
    { title: 'Tell us how you work', text: 'On your own, with a team, or across branches. Isowo lines up the first steps that fit.' },
    { title: 'Record a sale', text: 'Pick the items, take the money, share the receipt. Done in under a minute.' },
  ],
}

export const INDUSTRIES = {
  eyebrow: 'Industries',
  title: 'Built around your kind of trade.',
  cells: [
    { title: 'Salons, barbers and spas', text: 'One diary for all appointments, commission worked out per stylist, and regulars who keep returning.', features: ['Booking', 'Commission', 'Loyalty'] },
    { title: 'Shops and provisions', text: 'Know who bought on credit, what is left on the shelf and whether the till adds up.', features: ['Credit sales', 'Inventory', 'Register shifts'] },
    { title: 'Fashion and boutiques', text: 'Track each size and colour separately, and run offers to clear slow sellers.', features: ['Variants', 'Promotions', 'Broadcast'] },
    { title: 'Restaurants and bakeries', text: 'Shifts that reconcile, a record of who came late, and salaries sorted when the month closes.', features: ['Attendance', 'Shifts', 'Payroll'] },
    { title: 'Pharmacies', text: 'Stock counts you can stand behind, with supplier orders and their bills kept together.', features: ['Stock audit', 'Purchase orders', 'Taxes'] },
    { title: 'Wholesale and distribution', text: 'Quick quotes, a running balance for every retailer and goods sent between depots.', features: ['Quotes', 'Credit sales', 'Stock transfer'] },
  ],
}

export const REFERRAL = {
  eyebrow: 'Earn with Isowo',
  title: 'Know people who run shops?',
  text: 'If traders trust your word, in your market, your group chats or your feed, give them your Isowo code and get rewarded when they join.',
  primary: 'Get my referral code',
  secondary: 'See top referrers',
  steps: [
    { title: 'Claim your code', text: 'Tell us your name, your email and where to pay you. Your personal code is ready straight away.' },
    { title: 'Pass it on', text: 'Owners type your code when they create their Isowo account.' },
    // TODO(owner): confirm the referral reward amount.
    { title: 'Get rewarded', text: 'Reward to be confirmed. You earn each time a business you referred becomes a paying customer.' },
  ],
}

// TODO(owner): confirm plan prices, yearly prices and limits. Every figure below is a placeholder.
export const PRICE_PLACEHOLDER = 'Price to be confirmed'

export const PRICING = {
  eyebrow: 'Pricing',
  title: 'Start free. Add what makes you money.',
  note: 'Monthly and yearly billing. Prices and single-tool rates to be confirmed.',
  plans: [
    { id: 'free', name: 'Free', audience: 'For moving off pen and paper', price: '₦0', yearly: null, features: ['One store', 'Customers and items (limits to be confirmed)', 'Sales and receipts'], more: null, cta: 'Start free' },
    { id: 'solo', name: 'Solo', audience: 'For a business of one', price: PRICE_PLACEHOLDER, yearly: 'Yearly price to be confirmed', features: ['Credit sales', 'Stock audit', 'Financial reports', 'Product variants'], more: 'and more, list to be confirmed', cta: 'Choose Solo' },
    { id: 'staff', name: 'With Staff', audience: 'For a business with a team', price: PRICE_PLACEHOLDER, yearly: 'Yearly price to be confirmed', features: ['Everything in Solo', 'Purchase orders', 'Staff seats (number to be confirmed)', 'Promotions', 'Self check-in'], more: 'and more, list to be confirmed', cta: 'Choose With Staff' },
    { id: 'multi', name: 'Multi-Store', audience: 'For a business with several branches', price: PRICE_PLACEHOLDER, yearly: 'Yearly price to be confirmed', features: ['Everything in With Staff', 'Staff performance tracking', 'Extra stores (number to be confirmed)', 'Stock transfers'], more: 'and more, list to be confirmed', cta: 'Choose Multi-Store' },
  ],
  custom: { title: 'Build your own', text: 'Only need one or two tools? Pick single modules and pay for just those. Rates to be confirmed.', cta: 'Build my plan' },
}

// The trial is 14 days (confirmed). TODO(owner): decide what happens when it ends; the 7-day grace period is a placeholder.
export const TRIAL = {
  eyebrow: 'No surprises',
  title: 'Try it all. Lose nothing.',
  text: 'If you decide not to upgrade when the trial ends, your records stay put and you can carry on selling. Only extras beyond the free limits are paused.',
  stages: [
    { when: 'Day 1 to 14', title: 'Free trial', text: 'All tools switched on.', tone: 'primary' },
    { when: 'Day 15 to 21', title: 'Grace week', text: 'Everything still works while you choose.', tone: 'deep' },
    { when: 'After', title: 'Free plan', text: 'Extras become view-only. Selling and exports stay open.', tone: 'grey' },
  ],
}

export const FOUNDING = {
  eyebrow: 'Founding customers',
  title: 'Join early. Help us build it.',
  text: 'Become a founding customer for your trade and tell us what Isowo should do next. With your say-so, your shop could feature here.',
  points: ['First look at new tools before launch', 'Your business showcased, only if you agree'],
  cta: 'Apply as a founding customer',
}

export const FAQ = {
  title: 'What owners want to know',
  items: [
    // TODO(owner): confirm offline behaviour before promising it.
    { q: 'Can I use it when the network is down?', a: 'Offline selling is planned: sales would be kept on your device and sent once you reconnect. We will confirm exactly how it works before launch.' },
    { q: 'Will I need someone to install it?', a: 'No. A guided set-up covers your store, your first team member and your first item. Skip any part and return to it later. The checklist on your dashboard keeps track, and support is a message away inside the app.' },
    { q: 'What if I stop paying or never upgrade?', a: 'Your account stays open and your records stay where they are. After the trial and a short grace period, anything beyond the free plan becomes view-only until you subscribe again, then it all switches back on.' },
    // TODO(owner): confirm payment methods and providers.
    { q: 'How is payment made?', a: 'Payment options are being finalised and will be listed here, with monthly and yearly billing.' },
  ],
}

export const CLOSING = { title: 'Make your first sale today.', text: 'Free plan for good. 14 days of every tool. No card.', cta: 'Start free' }

export const FOOTER = {
  columns: [
    { title: 'Features', links: ['Inventory management', 'Point of sale', 'Credit sales tracker', 'Staff attendance', 'Payroll', 'Pricing'] },
    { title: 'Industries', links: ['Shops and provisions', 'Salons and barbers', 'Boutiques', 'Restaurants', 'Pharmacies'] },
  ],
}

// Kinds of business. `split` shows where $100 of sales typically goes.
// These are rounded teaching examples, not any company's real accounts.
// Events describe a whole industry, never a real company, and are invented for the games.
const T = (label, noun, how, split, events) => ({ label, noun, how, split, events });
export const TYPES = {
  cafe: T('Coffee chains', 'coffee chain', 'Sells many small, frequent treats. Regular visits matter more than any single cup.', [['Coffee, milk and food', 30], ['Staff', 28], ['Rent and shops', 17], ['Everything else and tax', 14], ['Profit', 11]], [
    ['Coffee bean prices jump after a poor harvest', -0.11, 'Each cup now costs more to make. Unless prices go up, profit shrinks, so shares are worth less to buyers.'],
    ['Iced drinks become the hit of the summer', 0.1, 'More visits with almost the same rent and staff means most of the extra sales turn into profit.'],
    ['Coffee chains report record sales, but investors hoped for more', -0.07, 'Good news can still push shares down. The price already included even higher hopes.']]),
  restaurant: T('Restaurant chains', 'restaurant chain', 'Turns ingredients and labour into meals. Full tables spread the rent over more customers.', [['Ingredients', 31], ['Staff', 29], ['Rent and kitchens', 16], ['Everything else and tax', 14], ['Profit', 10]], [
    ['Cheese and cooking oil costs climb sharply', -0.1, 'Ingredients are one of the biggest costs, so a jump there eats straight into profit.'],
    ['App orders make kitchens faster and busier', 0.11, 'Serving more meals with the same kitchen raises profit on every one.'],
    ['Diners start eating at home to save money', -0.09, 'Rent and staff still have to be paid when tables are empty, so profit falls faster than sales.']]),
  grocery: T('Grocery chains', 'grocery chain', 'Earns only a few cents on each dollar, but sells an enormous amount every day.', [['Buying the food', 75], ['Staff', 12], ['Shops and transport', 7], ['Everything else and tax', 4], ['Profit', 2]], [
    ['Shoppers switch to store-brand products', 0.07, 'Stores usually keep more of each dollar on their own brands.'],
    ['A price war breaks out between supermarkets', -0.1, 'With only about $2 of profit on $100, even a small price cut hurts a lot.'],
    ['People cook at home more as money gets tight', 0.06, 'Food is a need. Grocers often hold up when other shops struggle.']]),
  clothing: T('Clothing brands', 'clothing brand', 'Designs products, then sells the brand as much as the cloth. A strong name can charge more.', [['Making and shipping', 53], ['Staff', 14], ['Advertising', 10], ['Shops, everything else and tax', 13], ['Profit', 10]], [
    ['Warehouses fill up with unsold clothes', -0.13, 'Unsold stock has to be discounted, which cuts the profit on each item.'],
    ['A new trainer style sells out worldwide', 0.13, 'High demand means full prices and no discounts, so profit per pair rises.'],
    ['Shipping costs fall back to normal', 0.06, 'Making and moving products is the largest cost, so savings there go to profit.']]),
  online: T('Online marketplaces', 'online marketplace', 'Sells its own goods, charges other sellers fees, and often earns more from services than from the shop.', [['Buying and delivering goods', 62], ['Technology', 15], ['Staff and advertising', 11], ['Everything else and tax', 5], ['Profit', 7]], [
    ['Marketplaces raise the fees they charge sellers', 0.08, 'Fees cost almost nothing to collect, so most of the increase is profit.'],
    ['Delivery wages and fuel costs rise together', -0.08, 'Fast delivery is expensive. Millions of parcels multiply every extra cent.'],
    ['Governments look into rules for big online shops', -0.06, 'Nothing has changed yet, but buyers pay less when the future is less certain.']]),
  streaming: T('Streaming services', 'streaming service', 'Pays for content once, then shows it to everyone. Each extra subscriber costs very little.', [['Shows, films and music', 58], ['Technology', 9], ['Advertising', 10], ['Everything else and tax', 9], ['Profit', 14]], [
    ['Streaming services raise prices and few people cancel', 0.12, 'Costs stay the same, so nearly all of the extra money is profit.'],
    ['New subscriber numbers grow more slowly than expected', -0.14, 'Buyers paid high prices for fast growth. Slower growth means lower hopes, and a lower price.'],
    ['Bidding for hit shows pushes up content costs', -0.08, 'Content is by far the biggest bill, so rivals bidding for it hurts everyone.']]),
  delivery: T('Delivery and ride apps', 'delivery app', 'Connects customers, drivers and shops, and keeps a slice of each order.', [['Drivers and partners', 72], ['Technology', 9], ['Advertising and offers', 7], ['Everything else and tax', 6], ['Profit', 6]], [
    ['Apps start showing paid adverts to hungry customers', 0.1, 'An advert costs almost nothing to show, so it adds profit to every order.'],
    ['New rules raise minimum pay for drivers', -0.11, 'Driver pay is the largest cost. Apps must absorb it or charge customers more.'],
    ['Delivery apps cut discounts and orders hold steady', 0.08, 'If customers stay without offers, the money saved turns into profit.']]),
  fitness: T('Gym chains', 'gym chain', 'Sells memberships. Many members rarely come, which keeps costs down.', [['Buildings and machines', 36], ['Staff', 25], ['Advertising', 9], ['Everything else and tax', 17], ['Profit', 13]], [
    ['January sign-ups beat last year by a mile', 0.09, 'The building is already paid for, so new members add mostly profit.'],
    ['Home workouts are back in fashion', -0.09, 'Cancelled memberships lower sales while rent stays the same.'],
    ['Gyms spend heavily on new locations', -0.04, 'Spending comes now and profit comes later, if it comes. Some buyers would rather not wait.']]),
  telecom: T('Phone and internet companies', 'phone network', 'Builds an expensive network once, then collects a monthly bill for years.', [['Network and equipment', 42], ['Staff', 15], ['Phones and service costs', 19], ['Everything else, interest and tax', 12], ['Profit', 12]], [
    ['Interest rates rise and network loans cost more', -0.07, 'Networks are built with borrowed money. Higher interest takes a bite of profit.'],
    ['Customers stay with their phone company longer', 0.05, 'Keeping a customer is much cheaper than finding a new one.'],
    ['A rival offers half-price plans', -0.08, 'To keep customers, others may have to cut prices too.']]),
  devices: T('Technology companies', 'technology company', 'Sells devices or software, then earns again from services used on them.', [['Making the products', 45], ['Research', 13], ['Staff and shops', 10], ['Everything else and tax', 9], ['Profit', 23]], [
    ['People keep their old phones for another year', -0.08, 'Fewer sales of the main product, while research still has to be paid for.'],
    ['Paid apps and cloud storage keep growing', 0.09, 'Services cost little to deliver, so they earn more per dollar than devices.'],
    ['A key computer chip is in short supply', -0.09, 'Products that cannot be built cannot be sold, even when customers want them.']]),
  travel: T('Travel companies', 'travel company', 'An empty seat or room earns nothing, so filling the last few makes the profit.', [['Fuel and running costs', 45], ['Staff', 27], ['Planes, rooms and equipment', 14], ['Everything else and tax', 9], ['Profit', 5]], [
    ['Fuel prices fall for the third month', 0.1, 'Fuel is a huge cost, so cheaper fuel quickly lifts profit.'],
    ['Storms cancel thousands of trips', -0.09, 'Refunds go out while staff and equipment still cost money.'],
    ['Holiday bookings fill up early', 0.09, 'Full seats and rooms spread the fixed costs across more people.']]),
};

const C = (re, name, ticker, type, note) => ({ re, name, ticker, type, note });
// Well-known listed companies. Listings can change, and the page says so.
export const COMPANIES = [
  C(/starbucks/i, 'Starbucks', 'SBUX', 'cafe', 'Runs many of its own cafés and licenses others.'),
  C(/mcdonald/i, "McDonald's", 'MCD', 'restaurant', 'Most restaurants are run by franchise owners, who pay it fees and rent.'),
  C(/chipotle/i, 'Chipotle', 'CMG', 'restaurant', 'Runs its own restaurants with a short menu, which keeps kitchens simple.'),
  C(/domino['’]?s/i, "Domino's Pizza", 'DPZ', 'restaurant', 'Earns much of its money by supplying and charging fees to franchise owners.'),
  C(/walmart/i, 'Walmart', 'WMT', 'grocery', 'Uses its huge size to buy at low prices.'),
  C(/kroger/i, 'Kroger', 'KR', 'grocery', 'A supermarket group with many store names and its own brands.'),
  C(/costco/i, 'Costco', 'COST', 'grocery', 'Keeps prices low and earns a large part of its profit from membership fees.'),
  C(/\btarget\b/i, 'Target', 'TGT', 'grocery', 'Mixes everyday goods with its own clothing and home brands.'),
  C(/\bnike\b/i, 'Nike', 'NKE', 'clothing', 'Designs and markets products that other companies manufacture.'),
  C(/lululemon/i, 'Lululemon', 'LULU', 'clothing', 'Sells mainly through its own shops and website.'),
  C(/amazon|amzn|audible/i, 'Amazon', 'AMZN', 'online', 'Also rents computing power to other businesses, a very profitable part of the group.'),
  C(/\bebay\b/i, 'eBay', 'EBAY', 'online', 'Earns fees from sellers instead of owning the goods.'),
  C(/netflix/i, 'Netflix', 'NFLX', 'streaming', 'Earns mostly from subscriptions, with a cheaper plan that shows adverts.'),
  C(/spotify/i, 'Spotify', 'SPOT', 'streaming', 'Pays a large part of its income to music rights holders.'),
  C(/disney/i, 'Disney', 'DIS', 'streaming', 'Uses the same characters in films, streaming, shops and theme parks.'),
  C(/\buber/i, 'Uber', 'UBER', 'delivery', 'Uses one app and driver network for both rides and food.'),
  C(/doordash/i, 'DoorDash', 'DASH', 'delivery', 'Earns from restaurants, customer fees, memberships and adverts.'),
  C(/\blyft\b/i, 'Lyft', 'LYFT', 'delivery', 'Focuses on rides instead of food delivery.'),
  C(/planet fit/i, 'Planet Fitness', 'PLNT', 'fitness', 'Most gyms are run by franchise owners.'),
  C(/verizon/i, 'Verizon', 'VZ', 'telecom', 'Earns mostly from monthly wireless and internet bills.'),
  C(/at&t/i, 'AT&T', 'T', 'telecom', 'Runs wireless and fibre networks.'),
  C(/t-?mobile/i, 'T-Mobile US', 'TMUS', 'telecom', 'A wireless network that grew by joining with a rival.'),
  C(/\bapple\b/i, 'Apple', 'AAPL', 'devices', 'Sells devices, then earns again from apps, storage and subscriptions.'),
  C(/microsoft|xbox/i, 'Microsoft', 'MSFT', 'devices', 'Earns mostly from software and cloud computing for businesses.'),
  C(/google|youtube/i, 'Alphabet (Google)', 'GOOGL', 'devices', 'Most of its money comes from advertising.'),
  C(/airbnb/i, 'Airbnb', 'ABNB', 'travel', 'Takes a fee on each stay and does not own the homes.'),
  C(/united air/i, 'United Airlines', 'UAL', 'travel', 'Also earns from its loyalty programme and bank card partners.'),
  C(/delta air/i, 'Delta Air Lines', 'DAL', 'travel', 'Earns extra from premium seats and card partners.'),
];

// Companies people meet in other countries. These are checked first, because a shop can belong to a local company there.
const LOCAL = {
  us: [
    C(/\bkfc\b|pizza ?hut|taco bell/i, 'Yum! Brands (KFC, Pizza Hut)', 'YUM', 'restaurant', 'Owns the brands. Most of its restaurants are run by franchise owners who pay it fees.'),
    C(/burger king|popeyes|tim hortons/i, 'Restaurant Brands (Burger King, Popeyes)', 'QSR', 'restaurant', 'Owns several brands and earns mostly from franchise owners.'),
    C(/wendy['’]?s/i, 'Wendy’s', 'WEN', 'restaurant', 'Most restaurants are run by franchise owners.'),
    C(/shake shack/i, 'Shake Shack', 'SHAK', 'restaurant', 'Runs many of its own restaurants and licenses others.'),
    C(/olive garden|longhorn steak/i, 'Darden (Olive Garden, LongHorn)', 'DRI', 'restaurant', 'Runs several sit-down restaurant brands.'),
    C(/dutch bros/i, 'Dutch Bros', 'BROS', 'cafe', 'Mostly sells drinks from drive-through stands.'),
    C(/albertsons|safeway/i, 'Albertsons (Safeway)', 'ACI', 'grocery', 'A supermarket group with many store names.'),
    C(/dollar general/i, 'Dollar General', 'DG', 'grocery', 'Runs many small, low-cost shops, often in smaller towns.'),
    C(/instacart/i, 'Instacart', 'CART', 'delivery', 'Delivers groceries from other shops and sells adverts to brands.'),
    C(/t\.?j\.? ?maxx|marshalls|homegoods/i, 'TJX (TJ Maxx, Marshalls)', 'TJX', 'clothing', 'Buys extra stock from brands and sells it at a discount.'),
    C(/old navy|banana republic|athleta|\bgap\b/i, 'Gap (Old Navy, Gap)', 'GAP', 'clothing', 'Owns several clothing brands and sells them in its own shops.'),
    C(/\betsy\b/i, 'Etsy', 'ETSY', 'online', 'Earns fees from small sellers instead of owning the goods.'),
    C(/comcast|xfinity/i, 'Comcast (Xfinity)', 'CMCSA', 'telecom', 'Sells internet and also owns film and theme park businesses.'),
    C(/american air/i, 'American Airlines', 'AAL', 'travel', 'Also earns from its loyalty programme and bank card partners.'),
    C(/southwest air/i, 'Southwest Airlines', 'LUV', 'travel', 'Keeps running costs down by flying one family of planes.'),
    C(/marriott/i, 'Marriott', 'MAR', 'travel', 'Earns fees from hotels that other people own.'),
    C(/hilton/i, 'Hilton', 'HLT', 'travel', 'Earns fees from hotels that other people own.'),
  ],
  in: [
    C(/domino['’]?s|dunkin/i, 'Jubilant FoodWorks (Domino’s India)', 'NSE: JUBLFOOD', 'restaurant', 'Runs Domino’s in India and pays the American brand for the right to use its name.'),
    C(/starbucks/i, 'Starbucks', 'SBUX', 'cafe', 'In India, its cafés are run together with Tata Consumer Products.'),
    C(/\bkfc\b|pizza ?hut/i, 'Yum! Brands (KFC, Pizza Hut)', 'YUM', 'restaurant', 'Owns the brands. Other companies run the restaurants in India and pay it fees.'),
    C(/zomato|blinkit|eternal l/i, 'Eternal (Zomato, Blinkit)', 'NSE: ETERNAL', 'delivery', 'Delivers restaurant meals through Zomato and groceries through Blinkit.'),
    C(/swiggy|instamart/i, 'Swiggy', 'NSE: SWIGGY', 'delivery', 'Delivers meals, and groceries through Instamart.'),
    C(/(?:^|[^a-z])d-?mart\b|avenue ?supermart/i, 'Avenue Supermarts (DMart)', 'NSE: DMART', 'grocery', 'Keeps prices low with simple shops, many of which it owns instead of renting.'),
    C(/jio ?hotstar|hotstar/i, 'Reliance Industries (JioHotstar)', 'NSE: RELIANCE', 'streaming', 'A very large group. Streaming is only a small part, next to energy, shops and phones.'),
    C(/reliance ?(?:smart|fresh|retail|digital|trends)|jio ?mart|\bajio\b/i, 'Reliance Industries (Reliance Retail)', 'NSE: RELIANCE', 'grocery', 'A very large group that also earns from energy and phone networks.'),
    C(/(?:^|[^a-z])jio(?![a-z])|reliance ?jio/i, 'Jio Platforms', 'NSE: JPL', 'telecom', 'Runs the Jio phone network. Reliance Industries owns most of it.'),
    C(/airtel/i, 'Bharti Airtel', 'NSE: BHARTIARTL', 'telecom', 'Runs phone networks in India and in many African countries.'),
    C(/vodafone|\bvi (?:prepaid|postpaid|recharge)/i, 'Vodafone Idea (Vi)', 'NSE: IDEA', 'telecom', 'Two networks that joined together and carry a lot of debt.'),
    C(/flipkart|myntra/i, 'Walmart (Flipkart, Myntra)', 'WMT', 'online', 'The American company Walmart owns most of Flipkart, which owns Myntra.'),
    C(/meesho/i, 'Meesho', 'NSE: MEESHO', 'online', 'Connects small sellers with shoppers who want low prices.'),
    C(/nykaa|fsn e-?com/i, 'Nykaa', 'NSE: NYKAA', 'online', 'Sells beauty and fashion online and in its own shops.'),
    C(/zudio|westside|\btrent l/i, 'Trent (Zudio, Westside)', 'NSE: TRENT', 'clothing', 'Part of the Tata group. Sells mostly its own brands.'),
    C(/\bbata\b/i, 'Bata India', 'NSE: BATAINDIA', 'clothing', 'Sells shoes through a large network of shops.'),
    C(/irctc/i, 'IRCTC', 'NSE: IRCTC', 'travel', 'Sells train tickets online for Indian Railways and earns a fee on bookings.'),
    C(/indigo|interglobe/i, 'IndiGo', 'NSE: INDIGO', 'travel', 'Keeps costs down by flying mostly similar planes.'),
    C(/make ?my ?trip|goibibo|redbus/i, 'MakeMyTrip', 'MMYT', 'travel', 'Takes a fee on flights, hotels and bus tickets.'),
  ],
  sg: [
    C(/sheng ?siong/i, 'Sheng Siong', 'SGX: OV8', 'grocery', 'Runs supermarkets mostly in housing estates, and also sells its own brands.'),
    C(/guardian|7-?eleven|7-11/i, 'DFI Retail (Guardian, 7-Eleven)', 'SGX: D01', 'grocery', 'Runs health, beauty and convenience shops across Asia.'),
    C(/old chang kee/i, 'Old Chang Kee', 'SGX: 5ML', 'restaurant', 'Makes its snacks in central kitchens and sells them from small shops.'),
    C(/kimly|tonkichi/i, 'Kimly', 'SGX: 1D0', 'restaurant', 'Runs coffee shops and food stalls, and earns rent from other stall owners.'),
    C(/\bgrab/i, 'Grab', 'GRAB', 'delivery', 'Uses one app for rides, food and payments across Southeast Asia.'),
    C(/food ?panda/i, 'Delivery Hero (foodpanda)', 'DHER', 'delivery', 'A German company that runs food delivery apps in many countries.'),
    C(/shopee|\bsea l(?:td|imited)/i, 'Sea (Shopee)', 'SE', 'online', 'A Singapore company, listed in New York, that also makes games and offers loans.'),
    C(/lazada/i, 'Alibaba (Lazada)', 'BABA', 'online', 'The Chinese company Alibaba owns Lazada as one part of a large group.'),
    C(/uniqlo/i, 'Fast Retailing (Uniqlo)', 'Tokyo: 9983', 'clothing', 'Designs simple clothes and sells them through its own shops.'),
    C(/singtel/i, 'Singtel', 'SGX: Z74', 'telecom', 'Also owns parts of phone networks in several other countries, including India.'),
    C(/starhub/i, 'StarHub', 'SGX: CC3', 'telecom', 'Sells phone, internet and television plans.'),
    C(/comfort ?delgro|\bcdg\b|sbs transit/i, 'ComfortDelGro', 'SGX: C52', 'travel', 'Runs taxis, buses and trains in several countries.'),
    C(/singapore air|\bsia\b|krisflyer|\bscoot\b/i, 'Singapore Airlines', 'SGX: C6L', 'travel', 'Owns both Singapore Airlines and the cheaper airline Scoot.'),
  ],
};
const ALL = Object.fromEntries(Object.entries(LOCAL).map(([id, list]) => [id, [...list, ...COMPANIES.filter((c) => !list.some((x) => x.name === c.name))]]));
export const companiesFor = (region) => ALL[region] || COMPANIES;
// Any company the app knows, in any country.
export const isCompany = (name) => [COMPANIES, ...Object.values(LOCAL)].some((l) => l.some((c) => c.name === name));
export const matchCompany = (text, region) => companiesFor(region).find((c) => c.re.test(text));

// The public company behind a payment, if we know it.
export const companyOf = (t, region) => (['ignore', 'saving', 'income', 'fees', 'debt'].includes(t.cat) ? undefined
  : companiesFor(region).find((x) => x.name === t.merchant_name) || matchCompany(`${t.merchant_name || ''} ${t.name || ''}`, region));

// The kind of business behind a payment to a shop we do not know.
const BY_DETAIL = [[/COFFEE/, 'cafe'], [/GROCERIES/, 'grocery'], [/^FOOD_AND_DRINK/, 'restaurant'], [/TAXIS/, 'delivery'], [/TV_AND_MOVIES|MUSIC/, 'streaming'], [/CLOTHING/, 'clothing'], [/ONLINE_MARKET/, 'online'], [/ELECTRONICS/, 'devices'], [/GYMS/, 'fitness'], [/INTERNET|TELEPHONE/, 'telecom'], [/^TRAVEL/, 'travel']];
const kindOf = (t) => BY_DETAIL.find(([re]) => re.test(t.personal_finance_category?.detailed || ''))?.[1] || null;

// Everyone else who was paid. With the companies, this accounts for all spending.
export function findPlaces(rows, months, region, labels) {
  const by = new Map();
  for (const t of rows) {
    if (!labels[t.cat] || (t.amount > 0 && companyOf(t, region))) continue;
    const name = String(t.merchant_name || t.name || labels[t.cat]).trim().slice(0, 48); const e = by.get(name) || { name, label: labels[t.cat], type: kindOf(t), total: 0, count: 0 };
    e.total += t.amount; e.count += t.amount > 0 ? 1 : 0; by.set(name, e);
  }
  return [...by.values()].filter((e) => e.total > 0).map(({ total, ...e }) => ({ ...e, monthly: Math.max(1, Math.round(total / months)) })).sort((a, b) => b.monthly - a.monthly).slice(0, 150);
}

// The weekday most visits fall on, or null when there is no clear habit. 0 is Sunday.
function habit(days) {
  if (days.length < 6) return null; const n = Array(7).fill(0); for (const d of days) n[d] += 1; const top = Math.max(...n);
  return top / days.length >= 0.4 && n.filter((x) => x === top).length === 1 ? n.indexOf(top) : null;
}

export function findCompanies(rows, months, region, now = Date.now()) {
  const by = new Map();
  for (const t of rows) {
    const c = t.amount > 0 && companyOf(t, region);
    if (!c) continue;
    const e = by.get(c.name) || { name: c.name, ticker: c.ticker, type: c.type, note: c.note, total: 0, count: 0, recent: 0, times: 0, days: [] };
    e.total += t.amount; e.count += 1; e.days.push(new Date(Date.parse(t.authorized_date) || t.time).getUTCDay());
    if (now - t.time < 30 * 86400000) { e.recent += t.amount; e.times += 1; }
    by.set(c.name, e);
  }
  return [...by.values()].map(({ total, count, days, ...e }) => ({ ...e, recent: Math.round(e.recent), ...(count / months > 1.5 && habit(days) !== null && { day: habit(days) }), monthly: Math.max(1, Math.round(total / months)), visits: Math.max(1, Math.round(count / months)) })).sort((a, b) => b.monthly - a.monthly);
}

export const profitShare = (type) => TYPES[type].split.at(-1)[1];

// Three industries for the games: the learner's own first, then familiar ones.
export function pickTypes(companies, first, star) {
  companies = [...companies].sort((x, y) => (y.name === star) - (x.name === star));
  const own = [...new Set([...(first ? [first] : []), ...companies.map((c) => c.type)])];
  return [...new Set([...own, 'cafe', 'streaming', 'clothing'])].slice(0, 3).map((id) => ({ id, like: companies.find((c) => c.type === id)?.name || null }));
}

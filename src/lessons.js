const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export const buildLessons = (a) => [
  { id: 'budget', title: 'See where your money goes', time: '3 min', pages: [
    ['Two buckets', 'Needs keep your life running: rent, food at home, getting to work. Wants make it nicer: eating out, shopping, streaming.', `Your needs are about ${usd(a.needs)} a month and your wants about ${usd(a.wants)}.`],
    ['A starting point, not a rule', 'One popular guide splits take-home pay into 50% needs, 30% wants and 20% for saving and paying off debt. High rent can make that hard, so use it to spot gaps.', a.income ? `You are at ${Math.round((a.needs / a.income) * 100)}% needs and ${Math.round((a.wants / a.income) * 100)}% wants.` : 'No income shows in your data yet.'],
    ['Save first', 'Money you plan to save at the end of the month tends to disappear. Move it on payday instead, then spend what is left without guilt.', a.left > 0 ? `About ${usd(a.left)} a month is not spent right now.` : 'Finding even $20 to move on payday builds the habit.']],
    quiz: [
      ['Which one is a want?', ['Electricity bill', 'Food delivery', 'Bus pass'], 1, 'Food is a need. Having it delivered is the want.'],
      ['When is the best time to save?', ['On payday', 'Whatever is left at month end', 'Once a year'], 0, 'Saving first means spending cannot use it up.']] },
  { id: 'fund', title: 'Build a safety net', time: '3 min', pages: [
    ['Life sends surprise bills', 'A broken phone, a lost job, a dentist visit. An emergency fund is cash set aside so a surprise does not become debt.', `Your cash would cover about ${a.runway} months of needs.`],
    ['How much?', 'Three to six months of needs is a common target. It feels big, so begin with one month. Each step already protects you.', `For you, one month is ${usd(a.needs)} and three months is ${usd(a.needs * 3)}.`],
    ['Where to keep it', 'Somewhere safe that you can reach quickly, such as an insured savings account. Shares can be down on the exact day you need the money.', 'This is the one pot where boring is best.']],
    quiz: [
      ['Where should emergency money live?', ['One company’s shares', 'A savings account', 'Crypto'], 1, 'You need it to be there in full on a bad day.'],
      ['What does the target count?', ['Months of needs', 'Months of all spending', 'A fixed $10,000'], 0, 'In an emergency you would pause most wants.']] },
  { id: 'debt', title: 'Beat expensive debt', time: '3 min', pages: [
    ['Interest works against you too', 'Credit cards often charge around 20% a year or more. If you only pay the minimum, interest is added to interest.', a.cardDebt ? `You owe about ${usd(a.cardDebt)}. At 20% that costs roughly ${usd(a.cardDebt * 0.2)} a year.` : 'You show no card debt. Paying in full each month keeps it that way.'],
    ['A certain win', 'Paying off a 20% card saves you 20% for sure. No investment can honestly promise that. So expensive debt usually comes before investing.', 'If a job matches your retirement savings, that match can be worth taking first.'],
    ['Pick an order', 'Pay the minimum on everything, then put all extra money on the debt with the highest rate. When it is gone, roll that payment to the next one.', 'Some people start with the smallest debt for a quick win. Finishing matters most.']],
    quiz: [
      ['You have $500, a 20% card balance and an emergency fund. What usually helps most?', ['Invest it', 'Pay the card', 'Split it between five funds'], 1, 'Avoiding 20% interest is a certain gain.'],
      ['Which debt gets the extra money first?', ['Highest rate', 'Newest', 'Largest logo'], 0, 'The highest rate costs you most each month.']] },
  { id: 'compound', title: 'Let time do the work', time: '4 min', calculator: true, pages: [
    ['Growth on growth', 'When you invest, returns can earn their own returns. That is compounding. It starts slowly and speeds up, so time matters more than timing.', 'Try the calculator below with your own numbers.'],
    ['Prices rise too', 'If prices go up 3% a year, money under the mattress buys less each year. Investing is one way to try to stay ahead over many years.', 'The result is never smooth and never guaranteed.']],
    quiz: [
      ['Who usually ends up with more, at the same return?', ['$100 a month for 30 years', '$200 a month for 15 years', 'They tie'], 0, 'Both pay in $36,000. The first gives its money longer to grow.'],
      ['What makes compounding powerful?', ['Luck', 'Time', 'Checking prices daily'], 1, 'The later years add the most.']] },
  { id: 'risk', title: 'Spread your risk', time: '4 min', pages: [
    ['What you can own', 'A share is a small piece of a company. A bond is a loan that pays interest. A fund holds many of them at once.', 'Owning hundreds of companies means one failure barely hurts.'],
    ['Risk is a trade', 'Higher possible returns come with bigger falls. Broad share markets have dropped by a third or more at times. Recovery has often taken years.', 'Money you need within about five years usually does not belong in shares.'],
    ['When prices fall', 'A drop is a loss on paper until you sell. Many people hurt their results by selling in a panic and missing the recovery.', 'Practise this safely in Market City. One crash is always on its way.']],
    quiz: [
      ['Which is the most spread out?', ['Three tech companies', 'A broad index fund', 'Your employer’s shares'], 1, 'Three companies in one industry tend to fall together.'],
      ['You need the money next year. Where should it go?', ['Savings', 'Shares', 'A hot tip'], 0, 'There may be no time to recover from a fall.']] },
  { id: 'fees', title: 'Dodge fees and scams', time: '3 min', pages: [
    ['Small fees, big bite', 'A 1.5% yearly fee sounds tiny, but it comes out every year in good times and bad. Over decades it can swallow a large part of your growth.', `On $10,000 growing 7% for 30 years, a 1.5% fee leaves about ${usd(10000 * 1.055 ** 30)} instead of ${usd(10000 * 1.069 ** 30)} with a 0.1% fee.`],
    ['How scams sound', 'Guaranteed returns. Act today. Keep it secret. Send crypto or gift cards. Any one of these is a reason to stop.', 'Real investments can go down, and honest sellers say so.']],
    quiz: [
      ['"Guaranteed 20% a month" means', ['A lucky find', 'Almost certainly a scam', 'A high-fee fund'], 1, 'Nobody can guarantee that.'],
      ['Two funds hold the same things. Choose', ['The lower fee', 'The nicer app', 'The higher fee'], 0, 'With the same contents, lower cost leaves you more.']] },
];

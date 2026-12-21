// Site settings. Nothing secret belongs in this file: it is served to every visitor.
export const CONFIG = {
  name: 'Stanique',
  defaultTestDate: '2027-01-09',
  // true: everything is unlocked for everyone (pilot). false: sprints and full tests need paid access.
  openAccess: true,
  price: '$29',
  payUrl: '',     // Stripe Payment Link, once created
  // Accounts and saved progress. The key below is the publishable (public) key: it is meant to be
  // in the browser, and the database only lets a signed-in learner see their own rows.
  cloudUrl: 'https://flmtmihxpkcxvrasyyxt.supabase.co',
  cloudKey: 'sb_publishable_XYSthGYjuwXTMTv6RPgzmw__pgLuWd-',
  cloudLib: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
  contact: '',
};

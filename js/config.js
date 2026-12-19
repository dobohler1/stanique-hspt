// Site settings. Nothing secret belongs in this file: it is served to every visitor.
export const CONFIG = {
  name: 'Stanique',
  defaultTestDate: '2027-01-09',
  // true: everything is unlocked for everyone (pilot). false: sprints and full tests need paid access.
  openAccess: true,
  price: '$29',
  payUrl: '',     // Stripe Payment Link, once created
  syncUrl: '',    // results endpoint, once the backend exists
  syncKey: '',
  contact: '',
};

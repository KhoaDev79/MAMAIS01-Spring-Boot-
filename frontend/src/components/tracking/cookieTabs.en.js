/**
 * Bản tiếng Anh của các mục trong "Trung tâm tùy chọn quyền riêng tư" (TABS trong CookieConsent.jsx).
 * Cùng key / toggle / more với bản tiếng Việt. Sửa nội dung 1 bản thì sửa cả bản kia.
 */
export const COOKIE_TABS_EN = [
  {
    key: 'privacy',
    title: 'Your privacy',
    body: [
      'When you visit a website, it may store or retrieve information on your browser, mostly in the form of cookies. This information might be about you, your preferences or your device, and is mostly used to make the site work as you expect it to.',
      'The information does not usually directly identify you, but it can give you a more personalised experience. Because we respect your right to privacy, you can choose not to allow some types of cookies. Click on the different category headings to find out more and change your settings. Blocking some types of cookies may affect your experience of the site.',
    ],
    more: 'policy',
  },
  {
    key: 'necessary',
    title: 'Strictly necessary cookies',
    status: 'Always on',
    body: ['These cookies are needed for the website to work and cannot be switched off. They are only set in response to actions you take, such as signing in, adding to your bag or placing an order.'],
    items: ['Keeping you signed in', 'Your bag and any coupon applied', 'Guest shopping mode', 'Remembering your cookie choice'],
  },
  {
    key: 'functional',
    title: 'Functional cookies',
    status: 'Always on',
    body: ['These make features on the website more convenient. The data stays in your browser and is never sent to MAMAÉ Atelier servers.'],
    items: ['Your chat history with the virtual assistant (deleted after 24 hours)', 'Recently viewed products', 'Remembering that you have seen the welcome message'],
  },
  {
    key: 'analytics',
    title: 'Performance and analytics cookies',
    toggle: true,
    body: ['These help MAMAÉ Atelier understand how customers use the website so we can improve it and make better recommendations. Data is recorded anonymously. If you turn them off, we delete the anonymous ID from your browser and stop recording.'],
    items: ['Pages and products viewed', 'Adding / removing products from your bag, starting checkout, placing orders', 'How often the virtual assistant is opened and messaged (never the content)'],
  },
  {
    key: 'policy',
    title: 'Cookie policy',
    body: [
      'MAMAÉ Atelier only uses cookies for the purposes described in the other sections. Analytics cookies only run with your consent, and the data is recorded anonymously.',
      'You can change your choice or withdraw your consent at any time via “Cookies” at the bottom of the page. If you decline, we delete the anonymous ID from your browser and stop recording; your bag and sign-in keep working as normal.',
      'Data is processed in accordance with Decree 13/2023/ND-CP on personal data protection: collected only with consent and only for the stated purposes. For any questions, please contact MAMAÉ Atelier via the Contact page.',
    ],
    itemsTitle: 'We do NOT collect',
    items: [
      'The content of your messages with the virtual assistant or our staff',
      'Delivery details, passwords or payment information in analytics data',
      'We do not sell data or share it with third parties for advertising',
    ],
  },
];

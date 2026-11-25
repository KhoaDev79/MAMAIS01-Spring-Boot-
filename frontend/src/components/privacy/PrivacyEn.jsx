"use client";
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { H2, P, UL, B } from './parts';

/** Mục lục bản tiếng Anh (cùng id với bản tiếng Việt để link /privacy#chatbot vẫn đúng). */
export const SECTIONS_EN = [
  ['pham-vi', 'Scope'],
  ['du-lieu', 'Data we collect'],
  ['muc-dich', 'How we use your data'],
  ['cookie', 'Cookies and analytics'],
  ['chatbot', 'AI shopping assistant (chatbot)'],
  ['chia-se', 'Sharing data with third parties'],
  ['luu-tru', 'Storage and retention'],
  ['bao-mat', 'Data security'],
  ['quyen', 'Your rights'],
  ['tre-em', 'Children'],
  ['thay-doi', 'Changes to this policy'],
  ['lien-he', 'Contact'],
];

/** Chính sách quyền riêng tư — bản tiếng Anh, cùng nội dung với bản tiếng Việt (PrivacyPage). Sửa 1 bản thì sửa cả 2. */
export default function PrivacyEn() {
  return (
    <>
      <p className="mt-8 text-[12px] sm:text-[14px] leading-[1.75] text-[#3A3A3A]">
        MAMAÉ Atelier respects your privacy. This page explains what personal data we collect, what we use it for, where it is
        stored, who we share it with and what rights you have over your data, in accordance with Decree 13/2023/ND-CP on
        personal data protection.
      </p>

      <H2 id="pham-vi">1. Scope</H2>
      <P>
        This policy applies to the MAMAÉ Atelier website, including the online store, customer accounts, ordering, order lookup
        and the AI shopping assistant. By using the website, you agree to the data processing described here.
      </P>

      <H2 id="du-lieu">2. Data we collect</H2>
      <P>We only collect the data needed to sell to you and look after you as a customer:</P>
      <UL>
        <li><B>Account information:</B> name, email, profile picture (if you sign in with Google), phone number, and date of birth and gender if you choose to provide them.</li>
        <li><B>Delivery information:</B> recipient name, phone number, address (province / city, ward / commune, house number) and order notes.</li>
        <li><B>Order information:</B> products, sizes, quantities, prices, coupon codes, payment method, order status and purchase history (used to calculate your membership tier).</li>
        <li><B>Sign-in information:</B> your password (stored only as a one-way hash) or the 6-digit verification code sent by email (also stored only as a hash).</li>
        <li><B>Behavioural data (only if you accept analytics cookies):</B> pages viewed, products viewed, search terms, add-to-bag and checkout actions. See section 4.</li>
      </UL>
      <P>We <B>do not collect</B> bank card numbers and do not store the content of your conversations with the AI assistant.</P>

      <H2 id="muc-dich">3. How we use your data</H2>
      <UL>
        <li>To process, deliver and confirm your orders; to send order confirmation and status update emails.</li>
        <li>To create and protect your account: signing in, sending verification codes, resetting passwords and notifying you when your password changes.</li>
        <li>To calculate your membership tier and discount based on your total spend.</li>
        <li>To answer your questions through the AI assistant and our customer care staff.</li>
        <li>To improve the website: measuring views, popular products, search and AI assistant performance (only with your consent).</li>
        <li>To prevent fraud and abuse: limiting failed sign-ins, messages and code requests.</li>
      </UL>
      <P>We never sell your personal data to anyone.</P>

      <H2 id="cookie">4. Cookies and analytics</H2>
      <P>The website uses two kinds of browser storage:</P>
      <UL>
        <li><B>Essential (always on):</B> keeps you signed in and remembers your bag and cookie choice. The website does not work properly without them.</li>
        <li><B>Analytics (only with your consent):</B> a random anonymous browser ID and a session ID (expiring after 30 minutes of inactivity), used to measure shopping behaviour. This data contains no IP address, message content or delivery details, and is deleted automatically after 180 days.</li>
      </UL>
      <P>
        You can change or withdraw your choice at any time in{' '}
        <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}
          className="underline underline-offset-4 text-[#111] hover:text-[#5A5A5A]">Cookie settings</button>. If you decline, the anonymous ID is removed from your browser and no analytics data is sent.
      </P>

      <H2 id="chatbot">5. AI shopping assistant (chatbot)</H2>
      <UL>
        <li>Your messages are sent to Google&apos;s Gemini AI service to generate replies, together with your current bag so the advice is accurate.</li>
        <li>MAMAÉ Atelier does not store your conversations. We only record operational metrics such as response time and which tools were used.</li>
        <li>When you are signed in, the assistant can only see your own orders and membership tier. Guests must provide both the order number and the phone number to look up an order.</li>
        <li>Please do not share passwords, card numbers or other sensitive information in the chat.</li>
      </UL>

      <H2 id="chia-se">6. Sharing data with third parties</H2>
      <P>We only share data as far as necessary with the following technical partners:</P>
      <UL>
        <li><B>Google:</B> Google sign-in, sending email (Gmail) and the AI assistant (Gemini).</li>
        <li><B>MongoDB Atlas:</B> storing product content, analytics data and search indexes.</li>
        <li><B>Cloudinary:</B> storing and serving product images.</li>
        <li><B>Delivery partners:</B> the recipient&apos;s name, phone number and address for delivery.</li>
        <li><B>Competent authorities:</B> when required by law.</li>
      </UL>
      <P>Some partners may store data on servers outside Vietnam under their own privacy policies.</P>

      <H2 id="luu-tru">7. Storage and retention</H2>
      <UL>
        <li>Account and addresses: for as long as your account is active.</li>
        <li>Orders: for the period required for accounting records and handling complaints.</li>
        <li>Behavioural analytics data: deleted automatically after 180 days.</li>
        <li>Email verification codes: expire after 10 minutes and are deleted once used.</li>
      </UL>

      <H2 id="bao-mat">8. Data security</H2>
      <UL>
        <li>Passwords and verification codes are stored only as one-way hashes (BCrypt); MAMAÉ Atelier staff cannot see them.</li>
        <li>Verification codes can be used only once and are cancelled after 5 wrong attempts; repeated failed sign-ins temporarily lock sign-in for the account.</li>
        <li>Changing your password signs out every other device.</li>
        <li>Only authorised administrators can access customer data.</li>
      </UL>
      <P>No system is completely secure. If we discover an incident affecting your data, we will notify you as required by law.</P>

      <H2 id="quyen">9. Your rights</H2>
      <P>Under Decree 13/2023/ND-CP, you have the right to:</P>
      <UL>
        <li>Be informed about and consent to the processing of your data; withdraw your consent (for example, by turning off analytics cookies).</li>
        <li>View and edit your information in <Link href="/account" className="underline underline-offset-4 text-[#111]">Account</Link>.</li>
        <li>Request a copy of, restrict the processing of, or delete your personal data.</li>
        <li>Lodge a complaint if your rights are infringed.</li>
      </UL>
      <P>To exercise these rights, contact us as described in section 12. We will respond within the time required by law.</P>

      <H2 id="tre-em">10. Children</H2>
      <P>The website is not intended for children under 16. If you are a parent and know your child has provided us with data, please contact us so we can delete it.</P>

      <H2 id="thay-doi">11. Changes to this policy</H2>
      <P>We may update this policy when we change how we process data. The date of the latest update is shown at the top of this page.</P>

      <H2 id="lien-he">12. Contact</H2>
      <UL>
        <li>Email: contact@mamae.com</li>
        <li>Hotline: +84 387 466 222</li>
        <li>Or visit our <Link href="/contact" className="underline underline-offset-4 text-[#111]">Contact</Link> page.</li>
      </UL>
    </>
  );
}

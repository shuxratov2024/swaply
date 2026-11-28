import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Swaply — Foydalanish shartlari va Hamjamiyat qoidalari',
  description: 'Swaply ko‘nikma almashish platformasining foydalanish shartlari va xavfsizlik qoidalari.',
}

export default function TermsPage() {
  return (
    <div className="legal-page-shell">
      <div className="legal-card surface-card">
        <Link className="legal-back-link" href="/">
          <ArrowLeft size={14} /> Bosh sahifaga qaytish
        </Link>

        <div className="legal-header">
          <ShieldCheck size={20} />
          <h1>Foydalanish shartlari va Hamjamiyat qoidalari</h1>
        </div>
        <p className="legal-updated">Oxirgi yangilanish: 2026-yil</p>

        <section className="legal-section">
          <h2>1. Platforma maqsadi</h2>
          <p>
            Swaply — foydalanuvchilar o‘z bilimi, tajribasi va amaliy ko‘nikmalarini pul to‘lovisiz, o‘zaro vaqt va mahorat barteri asosida almashishi uchun mo‘ljallangan hamjamiyat platformasidir.
          </p>
        </section>

        <section className="legal-section">
          <h2>2. Barter va xavfsizlik qoidalari</h2>
          <ul>
            <li>Platformada tijoriy firibgarlik, noqonuniy xizmatlar va spam reklamalar joylashtirish qat’iyan taqiqlanadi.</li>
            <li>Birinchi uchrashuvlarni jamoat joyida yoki ochiq video qo‘ng‘iroq orqali o‘tkazish tavsiya etiladi.</li>
            <li>Boshqa foydalanuvchilarga oldindan naqd yoki karta orqali pul o‘tkazmang.</li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>3. Ichki tangalar</h2>
          <p>
            Swaply tangalari faqat platforma ichida aloqa ma’lumotlarini ochish uchun ishlatiladi. Tangalar uchinchi shaxslarga sotilmaydi va naqd pulga qaytarilmaydi.
          </p>
        </section>

        <section className="legal-section">
          <h2>4. Moderatsiya va hisobni bloklash</h2>
          <p>
            Qoidalarni buzgan, haqoratli xabarlar yuborgan yoki soxta ma’lumot tarqatgan hisoblar moderatorlar tomonidan ogohlantirishsiz bloklanishi mumkin.
          </p>
        </section>
      </div>
    </div>
  )
}

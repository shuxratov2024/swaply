import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Lock } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Swaply — Maxfiylik siyosati',
  description: 'Swaply platformasida foydalanuvchi ma’lumotlarini saqlash va himoya qilish siyosati.',
}

export default function PrivacyPage() {
  return (
    <div className="legal-page-shell">
      <div className="legal-card surface-card">
        <Link className="legal-back-link" href="/">
          <ArrowLeft size={14} /> Bosh sahifaga qaytish
        </Link>

        <div className="legal-header">
          <Lock size={20} />
          <h1>Maxfiylik siyosati</h1>
        </div>
        <p className="legal-updated">Oxirgi yangilanish: 2026-yil</p>

        <section className="legal-section">
          <h2>1. Qanday ma’lumotlar yig‘iladi</h2>
          <p>
            Ro‘yxatdan o‘tish va xizmatdan foydalanish jarayonida ismingiz, username, elektron pochta manzilingiz (yoki Google/Telegram hisobingiz identifikatori), shuningdek o‘zingiz ixtiyoriy ravishda kiritgan ko‘nikmalar, jins (faqat qidiruv filtri uchun ixtiyoriy) va aloqa vositalaringiz saqlanadi. Jins maydonini ro‘yxatdan o‘tishda ko‘rsatmasligingiz yoki istalgan vaqtda profil sozlamalaridan o‘zgartirishingiz mumkin.
          </p>
        </section>

        <section className="legal-section">
          <h2>2. Aloqa ma’lumotlarining himoyasi</h2>
          <p>
            Telefon raqamingiz, Telegram va WhatsApp manzillaringiz ochiq sahifada begonalarga ko‘rsatilmaydi. Ular faqat kontaktni tanga evaziga ochgan foydalanuvchilar uchun ko‘rinadi.
          </p>
        </section>

        <section className="legal-section">
          <h2>3. Sessiya va Cookie fayllari</h2>
          <p>
            Tizimga xavfsiz kirish va sessiyangizni saqlash uchun shifrlangan JWT hamda HttpOnly cookie mexanizmlari qo‘llaniladi. Parollar bcrypt algoritmi yordamida xeshlangan holda saqlanadi.
          </p>
        </section>

        <section className="legal-section">
          <h2>4. Murojaat</h2>
          <p>
            Shaxsiy ma’lumotlaringizni o‘chirish yoki tahrirlash bo‘yicha savollar uchun <a href="mailto:info@swaply.uz">info@swaply.uz</a> manziliga murojaat qiling.
          </p>
        </section>
      </div>
    </div>
  )
}

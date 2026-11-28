// @last-edited: 2026-11-29 UTC+7.
// @title: the default language set - the owner asked for many widely used languages, not just English.
// @state: every locale names the same product promise and the same next action; no invented customer or rating.

export type Locale = 'id' | 'en' | 'ar' | 'es' | 'fr' | 'de' | 'pt';

export const LOCALES: Locale[] = ['id', 'en', 'ar', 'es', 'fr', 'de', 'pt'];

export interface Copy {
  label: string;
  dir: 'ltr' | 'rtl';
  title: string;
  lede: string;
  proof: string;
  price: string;
  install: string;
  explore: string;
  slogan: string;
}

export const COPY: Record<Locale, Copy> = {
  id: {
    label: 'Bahasa Indonesia', dir: 'ltr',
    title: 'Agent Anda lanjut di Chrome yang sudah Anda masuki.',
    lede: 'Server MCP lokal yang memakai sesi browser Anda sendiri. Tidak ada sesi yang diekspor, tidak ada kredensial yang dikirim ke cloud. Hasil kerja menjadi berkas di komputer Anda.',
    proof: 'Bukti lima kali jalan dapat dibaca dan hasilnya bisa Anda unduh.',
    price: 'Mulai $1, sekali bayar',
    install: 'Pasang gratis',
    explore: 'Lihat harga',
    slogan: 'Satu agen, browser Anda sendiri.'
  },
  en: {
    label: 'English', dir: 'ltr',
    title: 'Your agent continues in the Chrome you are already signed into.',
    lede: 'A local MCP server that uses your own browser session. No session is exported, no credential is sent to a cloud. The result lands as a file on your machine.',
    proof: 'Five driven runs are documented, and the resulting files can be downloaded.',
    price: 'From $1, one payment',
    install: 'Install free',
    explore: 'See pricing',
    slogan: 'One agent, your own browser.'
  },
  ar: {
    label: 'العربية', dir: 'rtl',
    title: 'يعمل وكيلك داخل متصفح Chrome الذي سجّلت الدخول إليه بالفعل.',
    lede: 'خادم MCP محلي يستخدم جلسة متصفحك الخاصة. لا تُصدَّر الجلسة ولا تُرسل بيانات الدخول إلى السحابة، وتُحفظ النتيجة كملف على جهازك.',
    proof: 'خمس تجارب موثقة، ويمكن تنزيل الملفات الناتجة.',
    price: 'يبدأ من 1 دولار، دفعة واحدة',
    install: 'تثبيت مجاني',
    explore: 'عرض الأسعار',
    slogan: 'وكيل واحد، متصفحك الخاص.'
  },
  es: {
    label: 'Español', dir: 'ltr',
    title: 'Tu agente continúa en el Chrome donde ya iniciaste sesión.',
    lede: 'Un servidor MCP local que usa tu propia sesión del navegador. No se exporta la sesión ni se envían credenciales a la nube. El resultado se guarda como archivo en tu equipo.',
    proof: 'Cinco ejecuciones documentadas y archivos reales que puedes descargar.',
    price: 'Desde $1, un solo pago',
    install: 'Instalar gratis',
    explore: 'Ver precios',
    slogan: 'Un agente, tu propio navegador.'
  },
  fr: {
    label: 'Français', dir: 'ltr',
    title: 'Votre agent continue dans le Chrome où vous êtes déjà connecté.',
    lede: 'Un serveur MCP local qui utilise votre propre session de navigateur. Aucune session n’est exportée, aucun identifiant n’est envoyé dans le cloud. Le résultat devient un fichier sur votre machine.',
    proof: 'Cinq exécutions documentées, avec des fichiers téléchargeables.',
    price: 'À partir de 1 $, paiement unique',
    install: 'Installer gratuitement',
    explore: 'Voir les prix',
    slogan: 'Un agent, votre propre navigateur.'
  },
  de: {
    label: 'Deutsch', dir: 'ltr',
    title: 'Dein Agent arbeitet in dem Chrome weiter, in dem du bereits angemeldet bist.',
    lede: 'Ein lokaler MCP-Server, der deine eigene Browsersitzung nutzt. Keine Sitzung wird exportiert, keine Zugangsdaten in die Cloud gesendet. Das Ergebnis wird als Datei auf deinem Rechner gespeichert.',
    proof: 'Fünf dokumentierte Läufe und herunterladbare Ergebnisdateien.',
    price: 'Ab 1 $, einmalige Zahlung',
    install: 'Kostenlos installieren',
    explore: 'Preise ansehen',
    slogan: 'Ein Agent, dein eigener Browser.'
  },
  pt: {
    label: 'Português', dir: 'ltr',
    title: 'Seu agente continua no Chrome onde você já está conectado.',
    lede: 'Um servidor MCP local que usa a sua própria sessão do navegador. Nenhuma sessão é exportada e nenhuma credencial vai para a nuvem. O resultado vira um arquivo no seu computador.',
    proof: 'Cinco execuções documentadas, com arquivos reais para baixar.',
    price: 'A partir de $1, pagamento único',
    install: 'Instalar grátis',
    explore: 'Ver preços',
    slogan: 'Um agente, seu próprio navegador.'
  }
};

export const localeFromPath = (pathname: string): Locale => {
  const first = pathname.split('/')[1];
  return LOCALES.includes(first as Locale) ? first as Locale : 'id';
};

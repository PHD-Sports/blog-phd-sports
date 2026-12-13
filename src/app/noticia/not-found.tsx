import Link from 'next/link';

export default function NoticiaNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-[#131d2f] mb-4">Notícia não encontrada</h1>
        <p className="text-gray-600 mb-6">O conteúdo que você procura não existe ou foi removido.</p>
        <Link href="/" className="bg-[#ffdc61] text-[#131d2f] px-6 py-3 rounded-full font-semibold hover:bg-[#ffe580] transition-colors">
          Voltar para Home
        </Link>
      </div>
    </div>
  );
}

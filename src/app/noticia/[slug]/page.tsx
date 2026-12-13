import { Metadata } from 'next';
import { getNoticiaBySlug, getNoticias, getAllSlugs, getTagsFromNoticia } from '@/lib/supabase';
import NoticiaClient from './NoticiaClient';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { indexableRobots } from '@/lib/seo';

const findNoticia = cache(getNoticiaBySlug);

function extractFaqFromMarkdown(content: string): { question: string; answer: string }[] {
  const lines = content.split('\n');
  const faqs: { question: string; answer: string }[] = [];
  let inFaqSection = false;
  let currentQuestion = '';
  let currentAnswer: string[] = [];

  const flush = () => {
    if (!currentQuestion || currentAnswer.length === 0) return;
    faqs.push({
      question: currentQuestion.replace(/^#+\s*/, '').trim(),
      answer: currentAnswer.join(' ').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim(),
    });
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (line.startsWith('## ')) {
      if (inFaqSection) flush();
      inFaqSection = /perguntas frequentes|faq/i.test(line);
      currentQuestion = '';
      currentAnswer = [];
      continue;
    }

    if (!inFaqSection || !line) continue;

    if (line.startsWith('### ')) {
      flush();
      currentQuestion = line.replace(/^###\s*/, '').trim();
      currentAnswer = [];
      continue;
    }

    if (currentQuestion) currentAnswer.push(line.replace(/^[-*]\s*/, ''));
  }

  if (inFaqSection) flush();
  return faqs.slice(0, 8);
}

// Renderizar notícias dinamicamente para evitar cache de 404 em conteúdos recém-publicados
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;

  const noticia = await findNoticia(slug);
  
  if (!noticia) {
    return {
      title: 'Notícia não encontrada',
      robots: { index: false, follow: false },
      alternates: null,
      description: 'A página que você procura não foi encontrada.',
    };
  }

  const baseUrl = 'https://noticias.academiaphdsports.com.br';
  const url = `${baseUrl}/noticia/${noticia.slug}`;
  const imageUrl = noticia.imagem.startsWith('http') 
    ? noticia.imagem 
    : `${baseUrl}${noticia.imagem}`;

  const tags = getTagsFromNoticia(noticia);
  const keywords = [
    noticia.categoria,
    'Ph.D Sports',
    'fitness',
    'academia',
    'franquia',
    'musculação',
    'saúde',
    'bem-estar',
    'empreendedorismo fitness',
    'rede de academias',
    ...tags.map(t => t.nome),
    ...noticia.titulo.split(' ').filter(word => word.length > 4)
  ];

  return {
    title: noticia.titulo,
    description: noticia.resumo,
    keywords: [...new Set(keywords)],
    authors: [{ name: noticia.autor }],
    creator: 'Ph.D Sports',
    publisher: 'Ph.D Sports',
    robots: indexableRobots,
    openGraph: {
      type: 'article',
      locale: 'pt_BR',
      url: url,
      title: noticia.titulo,
      description: noticia.resumo,
      siteName: 'Ph.D Sports Blog',
      publishedTime: `${noticia.data}T12:00:00-03:00`,
      modifiedTime: `${noticia.data}T12:00:00-03:00`,
      authors: [noticia.autor],
      section: noticia.categoria,
      tags: keywords,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: noticia.titulo,
          type: 'image/jpeg',
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: noticia.titulo,
      description: noticia.resumo,
      images: [imageUrl],
      creator: '@phdsports',
      site: '@phdsports',
    },
    alternates: {
      canonical: url,
    },
    category: noticia.categoria,
  };
}

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function NoticiaPage({ params }: Props) {
  const { slug } = await params;

  const noticia = await findNoticia(slug);

  if (!noticia) {
    notFound();
  }

  const todasNoticias = await getNoticias();
  const outrasNoticias = todasNoticias.filter(n => n.id !== noticia.id).slice(0, 3);
  const tags = getTagsFromNoticia(noticia);
  const faqs = extractFaqFromMarkdown(noticia.conteudo);

  // Tempo de leitura estimado (200 palavras por minuto)
  const wordCount = noticia.conteudo.split(/\s+/).length;
  const tempoLeitura = Math.max(1, Math.ceil(wordCount / 200));

  const baseUrl = 'https://noticias.academiaphdsports.com.br';
  const imageUrl = noticia.imagem.startsWith('http') 
    ? noticia.imagem 
    : `${baseUrl}${noticia.imagem}`;

  // Schema.org - NewsArticle
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: noticia.titulo,
    description: noticia.resumo,
    image: [imageUrl],
    datePublished: `${noticia.data}T12:00:00-03:00`,
    dateModified: `${noticia.data}T12:00:00-03:00`,
    author: {
      '@type': 'Person',
      name: noticia.autor,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Ph.D Sports',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.academiaphdsports.com.br/logo-phd-sports.png',
        width: 300,
        height: 60,
      }
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${baseUrl}/noticia/${noticia.slug}`
    },
    articleSection: noticia.categoria,
    keywords: tags.map(t => t.nome).join(', '),
    inLanguage: 'pt-BR',
    isAccessibleForFree: true,
    wordCount: wordCount,
    timeRequired: `PT${tempoLeitura}M`,
    url: `${baseUrl}/noticia/${noticia.slug}`,
    thumbnailUrl: imageUrl,
    copyrightHolder: {
      '@type': 'Organization',
      name: 'Ph.D Sports',
    },
    copyrightYear: new Date(noticia.data).getFullYear(),
  };

  // Schema.org - BreadcrumbList
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: baseUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: noticia.categoria,
        item: `${baseUrl}/?categoria=${encodeURIComponent(noticia.categoria)}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: noticia.titulo,
        item: `${baseUrl}/noticia/${noticia.slug}`,
      }
    ]
  };

  // Schema.org - Organization
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Ph.D Sports',
    url: 'https://www.academiaphdsports.com.br',
    logo: 'https://www.academiaphdsports.com.br/logo-phd-sports.png',
    sameAs: [
      'https://www.instagram.com/academiaphdsports/',
      'https://www.facebook.com/academiaphdsports/',
    ],
  };

  const faqJsonLd = faqs.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  } : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      <NoticiaClient noticia={noticia} outrasNoticias={outrasNoticias} tags={tags} tempoLeitura={tempoLeitura} />
    </>
  );
}

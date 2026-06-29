const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { SitemapStream, streamToPromise } = require('sitemap');
const { Readable } = require('stream');

const BLOG_DIR = '/home/team/shared/marketing/blog';
const BASE_URL = 'https://coreunity.app'; // Production URL

class SEOService {
  static async getBlogPosts() {
    if (!fs.existsSync(BLOG_DIR)) {
      return [];
    }

    const files = fs.readdirSync(BLOG_DIR);
    const posts = files
      .filter(file => file.endsWith('.md'))
      .map(file => {
        const filePath = path.join(BLOG_DIR, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const { data, content: body } = matter(content);
        const slug = file.replace('.md', '');
        
        return {
          slug,
          title: data.title,
          date: data.date,
          author: data.author,
          category: data.category,
          description: data.description,
          og_image: data.og_image,
          tags: data.tags,
          content: body
        };
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    return posts;
  }

  static async getPostBySlug(slug) {
    const filePath = path.join(BLOG_DIR, `${slug}.md`);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const { data, content: body } = matter(content);

    return {
      slug,
      title: data.title,
      date: data.date,
      author: data.author,
      category: data.category,
      description: data.description,
      og_image: data.og_image,
      tags: data.tags,
      content: body
    };
  }

  static async getMetadata(urlPath) {
    // Default metadata
    const defaults = {
      title: "CoreUnity - Unified Health Tracking",
      description: "Consolidate your health data from Fitbit, Garmin, Apple Health, and more. Get actionable insights and predictive analytics.",
      og_image: "/marketing/images/core-unity-ph-header.png",
      og_type: "website"
    };

    // Landing page
    if (urlPath === '/' || urlPath === '/index.html') {
      return defaults;
    }

    // Blog posts
    if (urlPath.startsWith('/blog/')) {
      const slug = urlPath.replace('/blog/', '');
      const post = await this.getPostBySlug(slug);
      if (post) {
        return {
          title: `${post.title} | CoreUnity Blog`,
          description: post.description,
          og_image: post.og_image,
          og_type: "article"
        };
      }
    }

    return defaults;
  }

  static async generateSitemap() {
    const posts = await this.getBlogPosts();
    const links = [
      { url: '/', changefreq: 'daily', priority: 1.0 },
      ...posts.map(post => ({
        url: `/blog/${post.slug}`,
        changefreq: 'weekly',
        priority: 0.8
      }))
    ];

    const stream = new SitemapStream({ hostname: BASE_URL });
    return streamToPromise(Readable.from(links).pipe(stream)).then(data => data.toString());
  }

  static getRobotsTxt() {
    return `User-agent: *
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml`;
  }

  static validateSEO(content) {
    const results = {
      hasH1: content.includes('<h1'),
      hasMetaDescription: content.includes('name="description"'),
      hasOGTitle: content.includes('property="og:title"'),
      hasOGImage: content.includes('property="og:image"'),
      imagesMissingAlt: (content.match(/<img(?![^>]*\balt=)[^>]*>/g) || []).length
    };

    const isPass = results.hasH1 && results.hasMetaDescription && results.hasOGTitle && results.imagesMissingAlt === 0;
    
    return {
      isPass,
      details: results
    };
  }
}

module.exports = SEOService;

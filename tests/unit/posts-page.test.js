const path = require("node:path");
const ejs = require("ejs");

async function renderPostsTemplate(locals = {}) {
  const file = path.join(process.cwd(), "src", "views", "public", "posts.ejs");
  return ejs.renderFile(file, {
    title: "Посты | UNQX",
    description: "Все опубликованные посты пользователей UNQX.",
    cspNonce: "nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    image: "/brand/logo.PNG",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/posts",
    leaderboardEnabled: true,
    authPhotoUrl: "",
    userSession: null,
    posts: [
      {
        id: "post_1",
        content: "Первый публичный пост",
        createdAt: new Date("2026-11-19T13:00:00.000Z"),
        likesCount: 5,
        commentsCount: 2,
        recentCommenters: [{ name: "Амир" }, { name: "Вера" }],
        viewerHasLiked: true,
        postHref: "/ABC123#wall-post-post_1",
        author: {
          userId: "user_1",
          name: "Ali",
          handle: "ali",
          primarySlug: "ABC123",
          profileHref: "/ABC123",
          verified: true,
        },
        viewerFollowState: {
          canFollow: true,
          isFollowing: false,
        },
      },
    ],
    pagination: {
      page: 2,
      pageSize: 12,
      total: 25,
      totalPages: 3,
      hasMore: true,
    },
    adminSession: null,
    ...locals,
  });
}

describe("public posts page", () => {
  test("renders all-posts page with navigation, post actions, and pagination", async () => {
    const html = await renderPostsTemplate();

    expect(html).toContain("<h1");
    expect(html).toContain("Посты");
    expect(html).toContain('href="/posts"');
    expect(html).not.toContain("UNQX&nbsp;Leaders");
    expect(html).toMatch(/class="posts-item-link" href="\/posts\?page=2&amp;post=post_1"\s*>Первый публичный пост<\/a>/);
    expect(html).toContain('class="posts-composer" aria-label="Написать пост"');
    expect(html).toContain('href="#profile-icon-plus"');
    expect(html).not.toContain('class="posts-open"');
    expect(html).toContain('data-home-post-like');
    expect(html).toContain('data-home-post-comment');
    expect(html).toContain('data-home-post-share');
    expect(html).toContain('/vendor/html2canvas/html2canvas.min.js');
    expect(html).toContain('data-home-follow-button');
    expect(html).toContain("/ABC123#wall-post-post_1");
    expect(html).not.toContain("posts-menu-logo");
    expect(html).not.toContain("posts-comment-preview");
    expect(html).toContain("#profile-icon-post-verified");
    expect(html).toContain('href="#profile-icon-more"');
    expect(html).toMatch(/data-story-author>ali<\/a>\s*<span class="posts-verified"/);
    expect(html).not.toContain('data-story-author>Ali<');
    expect(html).not.toContain("home-latest-post-meta-row");
    expect(html).not.toContain("comments&nbsp;");
    expect(html).toContain('data-home-post-like-count>5</span>');
    expect(html).toContain('<span class="home-latest-post-action-value">2</span>');
    expect(html).toContain('<time datetime="2026-11-19T13:00:00.000Z" data-story-date>18:00 19.11.2026</time>');
    expect(html).toContain('class="posts-more" href="/posts?page=3"');
    expect(html).toContain("/posts?page=3");
    expect(html).toContain('href="/posts?page=2&amp;post=post_1#post-comments"');
    expect(html).not.toContain("posts-pagination");
    expect(html).toContain("25 публикаций");
    expect(html).not.toContain("2 / 3");
  });

  test("hides zero post action counters", async () => {
    const html = await renderPostsTemplate({
      posts: [
        {
          id: "post_zero",
          content: "Пост без реакций",
          createdAt: new Date(Date.now() - 60 * 1000),
          likesCount: 0,
          commentsCount: 0,
          viewerHasLiked: false,
          postHref: "/ZERO00#wall-post-post_zero",
          author: {
            name: "Zero",
            handle: "zero",
            primarySlug: "ZERO00",
            profileHref: "/ZERO00",
          },
          viewerFollowState: {
            canFollow: false,
            isFollowing: false,
          },
        },
      ],
      pagination: {
        page: 1,
        pageSize: 12,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    });

    expect(html).toContain('data-home-post-like-count></span>');
    expect(html).toContain('<span class="home-latest-post-action-value"></span>');
    expect(html).not.toContain('data-home-post-like-count>0</span>');
    expect(html).not.toContain('<span class="home-latest-post-action-value">0</span>');
    expect(html).not.toContain('data-story-verified');
  });

  test("shows the selected discussion and keeps the feed filter when returning", async () => {
    const html = await renderPostsTemplate({
      following: true,
      isDiscussionOpen: true,
      userSession: { userId: "user_2" },
      discussion: {
        id: "post_1",
        content: "Полный текст",
        createdAt: new Date("2026-11-19T13:00:00.000Z"),
        commentsEnabled: true,
        author: { name: "Ali", handle: "ali", primarySlug: "ABC123", profileHref: "/ABC123", verified: true },
        comments: [{ id: "comment_1", content: "Первый ответ", author: { name: "Amina" }, createdAt: new Date("2026-11-19T13:42:00.000Z") }],
      },
    });
    expect(html).toContain('class="posts-shell is-reading"');
    expect(html).toContain('href="/posts?feed=following&amp;page=2&amp;post=none#feed-post-post_1"');
    expect(html).toContain('href="/posts?feed=following&amp;page=3"');
    expect(html).toMatch(/<p>Первый ответ<\/p>\s*<time class="posts-comment-time" datetime="2026-11-19T13:42:00.000Z">[^<]+18:42<\/time>/);
    expect(html).not.toContain("data-post-reply");
    expect(html).toContain('data-endpoint="/api/cards/ABC123/wall-posts/post_1/comments"');
    expect(html).toContain('class="posts-handle">ali</small><span class="posts-verified"');
  });

  test("feed requests skip the document shell and keep filtered pagination", async () => {
    const html = await renderPostsTemplate({ feedOnly: true, following: true, userSession: { userId: "writer" } });
    expect(html).toContain('class="posts-results" data-feed="following"');
    expect(html).toContain('href="/posts?feed=following&amp;page=3"');
    expect(html).not.toMatch(/<!doctype|<script|<dialog/i);
  });

  test("posts page styles switch from a split view to a mobile reader", () => {
    const fs = require("node:fs");
    const styles = fs.readFileSync(path.join(process.cwd(), "public", "css", "public-posts.css"), "utf-8");
    expect(styles).toContain("grid-template-columns: minmax(0, 1.22fr) minmax(0, 1fr)");
    expect(styles).toContain(".posts-shell.is-reading :is(.posts-intro, .posts-feed) { display: none; }");
    expect(styles).toContain(".posts-reaction .posts-icon { width: 19px; height: 19px; }");
  });
});

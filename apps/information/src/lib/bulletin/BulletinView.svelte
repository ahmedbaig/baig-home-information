<script lang="ts">
  import { Button, EmptyState, Input, Textarea, Toggle } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import { BULLETIN_PAGE_SIZE, HOME_TIMEZONE, LOCALE, NOTICE_LEVELS } from '../constants';
  import { formatAgo } from '../shared/format';
  import LoadState from '../shared/LoadState.svelte';
  import { BulletinStore, emptyNotice } from './bulletin.svelte';
  import type { BulletinApi, Item } from './types';

  interface Props {
    api: BulletinApi;
    index: number;
    isAdmin: boolean;
  }

  let { api, index, isAdmin }: Props = $props();

  const store = new BulletinStore(untrack(() => api));
  let search = $state('');
  let notice = $state(emptyNotice());
  let showSources = $state(false);
  let message = $state<string | null>(null);

  const lead = $derived(store.list.find((item) => item.imageUrl) ?? store.list[0]);
  const rest = $derived(store.list.filter((item) => item !== lead));
  const columns = $derived(groupByCategory(rest).slice(0, 3));
  const wire = $derived(
    [...store.list].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 8)
  );
  const alsoIn = $derived(
    lead ? rest.filter((item) => item.category === lead.category).slice(0, 3) : []
  );
  const hhmm = new Intl.DateTimeFormat(LOCALE, {
    timeZone: HOME_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
  const today = new Intl.DateTimeFormat(LOCALE, {
    timeZone: HOME_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());
  const pages = $derived(
    Math.max(1, Math.ceil((store.items.data?.total ?? 0) / BULLETIN_PAGE_SIZE))
  );
  const lastFetched = $derived(
    (store.feeds.data ?? [])
      .map((feed) => feed.lastFetchedAt ?? '')
      .sort()
      .at(-1)
  );

  function groupByCategory(items: Item[]): { topic: string; items: Item[] }[] {
    const groups = new Map<string, Item[]>();
    for (const item of items) {
      const topic = item.category || 'Other';
      groups.set(topic, [...(groups.get(topic) ?? []), item]);
    }
    return [...groups].map(([topic, list]) => ({ topic, items: list.slice(0, 3) }));
  }

  const SOURCE_TONES = ['#5E6A7D', '#2D81FF', '#1659C4', '#8A8A94', '#B3261E', '#4A4A52'];

  function tone(name: string): string {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return SOURCE_TONES[h % SOURCE_TONES.length] ?? '#5E6A7D';
  }

  async function fetchNow() {
    const added = await store.fetchFeeds();
    if (added !== null) message = `${added} new item${added === 1 ? '' : 's'}`;
  }

  async function submitNotice(event: SubmitEvent) {
    event.preventDefault();
    if (!notice.title.trim()) return;
    if (await store.addNotice({ ...notice, title: notice.title.trim() })) notice = emptyNotice();
  }

  $effect(() => {
    untrack(() => void store.refresh());
    return () => store.stop();
  });
</script>

<div class="view">
  <header class="header">
    <div class="between">
      <span class="k">{today}</span>
      <span class="k">
        {store.feeds.data?.length ?? 0} sources{lastFetched ? ` · refreshed ${formatAgo(lastFetched)}` : ''}
      </span>
    </div>
    <h1 class="serif">The <i>Bulletin</i></h1>
    <div class="chips">
      <button type="button" class={['chip', { on: store.category === '' }]} onclick={() => store.filter('')}>
        Everything
      </button>
      {#each store.categories as topic (topic)}
        <button type="button" class={['chip', { on: store.category === topic }]} onclick={() => store.filter(topic)}>
          {topic}
        </button>
      {/each}
      <form
        class="search"
        onsubmit={(event) => {
          event.preventDefault();
          void store.filter(store.category, search.trim());
        }}
      >
        <input type="search" aria-label="Search headlines" placeholder="Search headlines" bind:value={search} />
      </form>
      {#if isAdmin}
        <button type="button" class="chip" disabled={store.busy} onclick={fetchNow}>Fetch now</button>
      {/if}
    </div>
  </header>

  {#if store.error}
    <section class="glass strip"><p class="error">{store.error.message}</p></section>
  {/if}
  {#if message}<p class="note">{message}</p>{/if}

  {#if (store.notices.data ?? []).length}
    <div class="notices">
      {#each store.notices.data ?? [] as item (item.id)}
        <section class={['glass', 'strip', 'level-' + item.level]}>
          <div class="notice-head">
            <span class="mono level">{item.level}</span>
            {#if item.pinned}<span class="k">pinned</span>{/if}
            <strong>{item.title}</strong>
            {#if isAdmin}
              <button type="button" class="link" onclick={() => store.removeNotice(item.id)}>Remove</button>
            {/if}
          </div>
          {#if item.body}<p class="body muted">{item.body}</p>{/if}
        </section>
      {/each}
    </div>
  {/if}

  <div class="layout">
    <div class="main">
      <LoadState state={store.items} what="the bulletin" onretry={() => store.items.refresh()}>
        {#if !lead}
          <section class="glass strip">
            <EmptyState
              label="Empty"
              title="No stories yet"
              message={isAdmin ? 'Add a feed source or fetch now.' : 'Nothing has been fetched yet.'}
            />
          </section>
        {:else}
          <article class="lead">
            <a class="image" href={lead.link} target="_blank" rel="noreferrer" aria-label={lead.title}>
              {#if lead.imageUrl}
                <img src={lead.imageUrl} alt="" loading="lazy" />
              {:else}
                <span class="glass mono placeholder">no lead image</span>
              {/if}
            </a>
            <div class="copy">
              <span class="k slate">Lead · {lead.feedName} · {formatAgo(lead.publishedAt)}</span>
              <h2 class="serif"><a href={lead.link} target="_blank" rel="noreferrer">{lead.title}</a></h2>
              {#if lead.summary}<p class="summary">{lead.summary}</p>{/if}
              {#if alsoIn.length}
                <span class="mono also">
                  Also in {lead.category || 'Other'}: {[...new Set(alsoIn.map((item) => item.feedName))].join(', ')}
                </span>
              {/if}
            </div>
          </article>

          <div class="cols">
            {#each columns as column (column.topic)}
              <section class="col">
                <h3 class="k ink">{column.topic}</h3>
                {#each column.items as item (item.id)}
                  <a class="story" href={item.link} target="_blank" rel="noreferrer">
                    <span class="mono small muted">{item.feedName} · {formatAgo(item.publishedAt)}</span>
                    <span class="serif headline">{item.title}</span>
                  </a>
                {/each}
              </section>
            {/each}
          </div>

          {#if pages > 1}
            <div class="pager">
              <button type="button" class="chip" disabled={store.page === 0} onclick={() => store.goToPage(store.page - 1)}>Newer</button>
              <span class="k">page {store.page + 1} of {pages}</span>
              <button type="button" class="chip" disabled={store.page + 1 >= pages} onclick={() => store.goToPage(store.page + 1)}>Older</button>
            </div>
          {/if}
        {/if}
      </LoadState>
    </div>

    <aside class="glass wire" aria-labelledby="wire-h">
      <div class="wire-head">
        <h2 id="wire-h" class="k">The wire</h2>
        <span class="mono live">● live</span>
      </div>
      {#each wire as item (item.id)}
        <a class="entry" href={item.link} target="_blank" rel="noreferrer">
          <span class="mono time">{hhmm.format(new Date(item.publishedAt))}</span>
          <span class="text">
            <span class="mono src" style:color={tone(item.feedName)}>{item.feedName}</span>
            <span class="title">{item.title}</span>
          </span>
        </a>
      {/each}
      {#if wire.length === 0}<EmptyState quiet title="Nothing on the wire" message="New items land here as they arrive." />{/if}
      <button type="button" class="manage" onclick={() => (showSources = !showSources)}>
        {showSources ? 'Hide sources' : 'Manage sources →'}
      </button>
      {#if showSources}
        <ul class="sources">
          {#each store.feeds.data ?? [] as feed (feed.id)}
            <li>
              <strong>{feed.name}</strong>
              <span class="k">{feed.category} · {feed.items ?? 0} items · {feed.lastFetchedAt ? formatAgo(feed.lastFetchedAt) : 'never'}</span>
              {#if feed.lastError}<span class="error small">{feed.lastError}</span>{/if}
            </li>
          {/each}
        </ul>
      {/if}
    </aside>
  </div>

  {#if isAdmin}
    <section class="glass post">
      <h2 class="k">Post a home notice</h2>
      <form class="notice-form" onsubmit={submitNotice}>
        <Input label="Title" bind:value={notice.title} required maxlength={200} />
        <Textarea label="Body" bind:value={notice.body} rows={3} maxlength={5000} />
        <div class="row">
          <label class="k">
            Level
            <select bind:value={notice.level}>
              {#each NOTICE_LEVELS as level (level)}<option value={level}>{level}</option>{/each}
            </select>
          </label>
          <Toggle label="Pinned" checked={notice.pinned} onchange={(on) => (notice.pinned = on)} />
          <Button variant="primary" type="submit" disabled={store.busy}>Post</Button>
        </div>
      </form>
    </section>
  {/if}
</div>

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }

  .header {
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-bottom: 1px solid rgba(16, 16, 20, 0.216);
    padding-bottom: 16px;
  }

  .between {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  h1 {
    margin: 0;
    font-size: 96px;
    line-height: 0.9;
    letter-spacing: -0.02em;
  }

  h1 :global(i) {
    color: var(--accent-ink);
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .chip.on {
    background: transparent;
    border-color: rgba(45, 129, 255, 0.4);
    color: var(--ink);
  }

  .chip:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .search {
    margin-left: auto;
  }

  .search input {
    min-height: 36px;
    min-width: 220px;
    padding: 0 12px;
    border: 1px solid rgba(16, 16, 20, 0.2);
    background: var(--raised);
    color: var(--ink);
    font: inherit;
    font-size: 13px;
  }

  .strip {
    padding: 14px 18px;
  }

  .notices {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .notice-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .notice-head strong {
    flex: 1;
  }

  .level {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 2px 7px;
    border: 1px solid currentColor;
    color: var(--accent-ink);
  }

  .level-warning .level {
    color: var(--slate);
  }

  .level-alert .level {
    color: var(--danger);
  }

  .link {
    border: 0;
    background: none;
    padding: 0;
    color: var(--accent-ink);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .layout {
    display: flex;
    flex-wrap: wrap;
    gap: 26px;
  }

  .main {
    flex: 999 1 640px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .lead {
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
  }

  .image {
    flex: 1 1 360px;
    aspect-ratio: 16 / 10;
    background: rgba(16, 16, 20, 0.072);
    border: 1px solid rgba(16, 16, 20, 0.144);
    display: flex;
    align-items: flex-end;
    padding: 14px;
    box-sizing: border-box;
    position: relative;
    overflow: hidden;
  }

  .image img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .placeholder {
    padding: 5px 10px;
    font-size: 11px;
    color: var(--ink-74);
  }

  .copy {
    flex: 1 1 300px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .lead h2 {
    margin: 0;
    font-size: 46px;
    line-height: 1.02;
  }

  a {
    color: var(--ink);
  }

  a:hover {
    color: var(--accent-ink);
  }

  .summary {
    margin: 0;
    font-size: 16px;
    line-height: 1.6;
    color: var(--ink-74);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .also {
    font-size: 12px;
    color: var(--ink-60);
  }

  .slate {
    color: var(--slate);
  }

  .ink {
    color: var(--ink);
  }

  .cols {
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
    border-top: 1px solid rgba(16, 16, 20, 0.144);
    padding-top: 20px;
  }

  .col {
    flex: 1 1 220px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }

  .col h3 {
    margin: 0;
    font-family: var(--font-mono);
    letter-spacing: 0.1em;
    line-height: 1.5;
  }

  .story {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .headline {
    font-size: 22px;
    line-height: 1.15;
  }

  .small {
    font-size: 11px;
  }

  .muted {
    color: var(--ink-60);
  }

  .body {
    margin: 0;
    font-size: 13px;
  }

  .wire {
    flex: 1 1 300px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-self: flex-start;
  }

  .wire-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .wire h2 {
    margin: 0;
    font-family: var(--font-mono);
    line-height: 1.5;
    letter-spacing: 0.1em;
  }

  .live {
    font-size: 11px;
    color: var(--accent-ink);
  }

  .entry {
    display: flex;
    gap: 12px;
    padding: 10px 0;
    border-top: 1px solid rgba(16, 16, 20, 0.108);
  }

  .time {
    flex: 0 0 44px;
    font-size: 11px;
    color: var(--ink-60);
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .src {
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .title {
    font-size: 14px;
    line-height: 1.4;
  }

  .manage {
    margin-top: 8px;
    padding: 0;
    border: 0;
    background: none;
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    font: inherit;
    font-size: 13px;
    color: var(--accent-ink);
    cursor: pointer;
  }

  .sources {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .sources li {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 13px;
  }

  .pager {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }

  .post {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .post h2 {
    margin: 0;
    font-family: var(--font-mono);
    line-height: 1.5;
  }

  .notice-form {
    display: grid;
    gap: 12px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  select {
    margin-left: 6px;
    min-height: 32px;
    font: inherit;
    border: 1px solid var(--line);
    background: transparent;
  }

  .error {
    margin: 0;
    color: var(--danger);
  }

  .note {
    margin: 0;
    color: var(--ink-60);
  }
</style>

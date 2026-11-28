<script lang="ts">
  import { Badge, Button, EmptyState, Eyebrow, Input, Panel, Textarea, Toggle } from '@dashboard/ui';
  import { untrack } from 'svelte';
  import { BULLETIN_PAGE_SIZE, NOTICE_LEVELS } from '../constants';
  import { formatAgo, formatTime } from '../shared/format';
  import LoadState from '../shared/LoadState.svelte';
  import PageHeader from '../shared/PageHeader.svelte';
  import { BulletinStore, emptyNotice } from './bulletin.svelte';
  import type { BulletinApi, Item, NoticeLevel } from './types';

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
  const columns = $derived(groupByCategory(rest));
  const wire = $derived(
    [...store.list].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 12)
  );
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
    return [...groups].map(([topic, list]) => ({ topic, items: list.slice(0, 5) }));
  }

  function levelTone(level: NoticeLevel): 'neutral' | 'accent' | 'danger' {
    return level === 'alert' ? 'danger' : level === 'warning' ? 'accent' : 'neutral';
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
    void store.refresh();
    return () => store.stop();
  });
</script>

<div class="view">
  <PageHeader {index} eyebrow="{store.feeds.data?.length ?? 0} sources" title="The" accent="Bulletin">
    {#snippet aside()}
      {#if lastFetched}<span>refreshed {formatAgo(lastFetched)}</span>{/if}
      {#if isAdmin}
        <Button size="sm" disabled={store.busy} onclick={fetchNow}>Fetch now</Button>
      {/if}
    {/snippet}
  </PageHeader>

  {#if store.error}
    <Panel><p class="error">{store.error.message}</p></Panel>
  {/if}
  {#if message}<p class="note">{message}</p>{/if}

  {#if (store.notices.data ?? []).length}
    <div class="notices">
      {#each store.notices.data ?? [] as item (item.id)}
        <Panel class="notice">
          <div class="notice-head">
            <Badge tone={levelTone(item.level)}>{item.level}</Badge>
            {#if item.pinned}<span class="k">pinned</span>{/if}
            <strong>{item.title}</strong>
            {#if isAdmin}
              <Button size="sm" variant="ghost" onclick={() => store.removeNotice(item.id)}>Remove</Button>
            {/if}
          </div>
          {#if item.body}<p class="muted">{item.body}</p>{/if}
        </Panel>
      {/each}
    </div>
  {/if}

  <div class="filters">
    <button class={['chip', { on: store.category === '' }]} onclick={() => store.filter('')}>
      Everything
    </button>
    {#each store.categories as topic (topic)}
      <button class={['chip', { on: store.category === topic }]} onclick={() => store.filter(topic)}>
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
      <Input label="Search" hideLabel placeholder="Search headlines" bind:value={search} />
    </form>
  </div>

  <LoadState state={store.items} what="the bulletin" onretry={() => store.items.refresh()}>
    {#if !store.list.length}
      <Panel>
        <EmptyState
          label="Empty"
          title="No stories yet"
          message={isAdmin ? 'Add a feed source or fetch now.' : 'Nothing has been fetched yet.'}
        />
      </Panel>
    {:else}
      <div class="top">
        {#if lead}
          <Panel class="lead">
            {#if lead.imageUrl}<img src={lead.imageUrl} alt="" loading="lazy" />{/if}
            <Eyebrow>Lead · {lead.feedName} · {formatAgo(lead.publishedAt)}</Eyebrow>
            <h2><a href={lead.link} target="_blank" rel="noreferrer">{lead.title}</a></h2>
            {#if lead.summary}<p class="muted clamp">{lead.summary}</p>{/if}
          </Panel>
        {/if}
        <Panel class="wire">
          <Eyebrow>The wire <span class="live">● live</span></Eyebrow>
          <ol>
            {#each wire as item (item.id)}
              <li>
                <span class="k">{formatTime(item.publishedAt)}</span>
                <span class="k">{item.feedName}</span>
                <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a>
              </li>
            {/each}
          </ol>
        </Panel>
      </div>

      <div class="columns">
        {#each columns as column (column.topic)}
          <Panel>
            <Eyebrow>{column.topic}</Eyebrow>
            <ul>
              {#each column.items as item (item.id)}
                <li>
                  <span class="k">{item.feedName} · {formatAgo(item.publishedAt)}</span>
                  <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a>
                </li>
              {/each}
            </ul>
          </Panel>
        {/each}
      </div>

      {#if pages > 1}
        <div class="pager">
          <Button size="sm" disabled={store.page === 0} onclick={() => store.goToPage(store.page - 1)}>
            Newer
          </Button>
          <span class="k">page {store.page + 1} of {pages}</span>
          <Button
            size="sm"
            disabled={store.page + 1 >= pages}
            onclick={() => store.goToPage(store.page + 1)}
          >
            Older
          </Button>
        </div>
      {/if}
    {/if}
  </LoadState>

  <div class="bottom">
    <Panel>
      <div class="row">
        <Eyebrow>Sources</Eyebrow>
        <Button size="sm" variant="ghost" onclick={() => (showSources = !showSources)}>
          {showSources ? 'Hide' : 'Manage sources →'}
        </Button>
      </div>
      {#if showSources}
        <ul class="sources">
          {#each store.feeds.data ?? [] as feed (feed.id)}
            <li>
              <strong>{feed.name}</strong>
              <span class="k">{feed.category} · {feed.items ?? 0} items</span>
              {#if feed.lastError}<span class="error">{feed.lastError}</span>{/if}
              <span class="k">{feed.lastFetchedAt ? formatAgo(feed.lastFetchedAt) : 'never'}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </Panel>

    {#if isAdmin}
      <Panel>
        <Eyebrow>Post a home notice</Eyebrow>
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
      </Panel>
    {/if}
  </div>
</div>

<style>
  .view {
    display: grid;
    gap: var(--space-gap);
    min-width: 0;
  }

  .filters,
  .row,
  .notice-head,
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .row {
    justify-content: space-between;
  }

  .pager {
    justify-content: flex-end;
  }

  .search {
    margin-left: auto;
    min-width: 220px;
  }

  .chip {
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid var(--line-strong, var(--line));
    background: transparent;
    color: var(--ink-60);
    font: inherit;
    font-size: var(--size-body);
    cursor: pointer;
  }

  .chip.on {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }

  .notices {
    display: grid;
    gap: 8px;
  }

  .notice-head strong {
    flex: 1;
  }

  .top {
    display: grid;
    grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
    gap: var(--space-gap);
  }

  .top :global(.lead img) {
    width: 100%;
    max-height: 320px;
    object-fit: cover;
    margin-bottom: 12px;
  }

  h2 {
    font-family: var(--font-display);
    font-size: 28px;
    letter-spacing: var(--tracking-display);
    margin: 8px 0;
  }

  a {
    color: var(--ink);
    text-decoration: none;
  }

  a:hover {
    color: var(--accent-text, var(--accent));
  }

  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-gap);
  }

  ul,
  ol {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
    display: grid;
    gap: 12px;
  }

  li {
    display: grid;
    gap: 2px;
  }

  .top :global(.wire li) {
    grid-template-columns: auto 1fr;
    column-gap: 10px;
  }

  .top :global(.wire li a) {
    grid-column: 1 / -1;
  }

  .sources li {
    grid-template-columns: 1fr auto;
  }

  .bottom {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: var(--space-gap);
    align-items: start;
  }

  .notice-form {
    display: grid;
    gap: 12px;
    margin-top: 12px;
  }

  select {
    margin-left: 6px;
    min-height: 32px;
    font: inherit;
    border: 1px solid var(--line);
    background: transparent;
  }

  .k {
    font-family: var(--font-mono);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--ink-60);
  }

  .live {
    color: var(--accent);
  }

  .muted {
    color: var(--ink-60);
  }

  .clamp {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .error {
    color: var(--danger);
  }

  .note {
    margin: 0;
    color: var(--ink-60);
  }

  @media (max-width: 900px) {
    .top {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

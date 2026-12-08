/** /internal/* — scheduler, triggers and menu items mapped in devvit.json. */
import { Hono } from 'hono';
import { context, settings, type TaskResponse } from '@devvit/web/server';
import type { TriggerResponse, UiResponse } from '@devvit/web/shared';
import { dateKey } from '../../shared/engine';
import { ensureCasePost } from '../core/posts';

export const internal = new Hono();

const autoPost = async (): Promise<boolean> =>
  (await settings.get<boolean>('autoPost')) ?? true;

internal.post('/scheduler/daily-case', async (c) => {
  if (await autoPost()) {
    const res = await ensureCasePost(dateKey(Date.now()));
    console.log('daily-case', JSON.stringify(res));
  }
  return c.json<TaskResponse>({});
});

internal.post('/triggers/on-app-install', async (c) => {
  try {
    const res = await ensureCasePost(dateKey(Date.now()));
    console.log(`Installed in r/${context.subredditName}`, JSON.stringify(res));
  } catch (e) {
    console.error('install post failed', e);
  }
  return c.json<TriggerResponse>({});
});

const menuPost = (force: boolean) => async (c: import('hono').Context) => {
  try {
    const res = await ensureCasePost(dateKey(Date.now()), force);
    if (!res)
      return c.json<UiResponse>({
        showToast: 'A post is already being created. Try again in a moment.',
      });
    return c.json<UiResponse>({
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${res.postId.replace(/^t3_/, '')}`,
    });
  } catch (e) {
    console.error('menu post failed', e);
    return c.json<UiResponse>({ showToast: "Failed to create today's case" });
  }
};

internal.post('/menu/post-today', menuPost(false));
internal.post('/menu/repost-today', menuPost(true));

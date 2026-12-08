import { context, reddit, redis } from '@devvit/web/server';
import { caseForDate, dayNumber } from '../../shared/engine';
import { K } from './store';

export const postTitle = (date: string): string => {
  const c = caseForDate(date);
  return `🕵️ Alibi #${dayNumber(date)}: ${c.title}. Who took ${c.item}?`;
};

/** Create the post for `date` at most once (SET NX claim against races). */
export async function ensureCasePost(
  date: string,
  force = false
): Promise<{ postId: string; created: boolean } | null> {
  if (force) await redis.del(K.post(date));
  const existing = await redis.get(K.post(date));
  if (existing && existing !== 'pending')
    return { postId: existing, created: false };
  const claimed = await redis.set(K.post(date), 'pending', {
    nx: true,
    expiration: new Date(Date.now() + 5 * 60_000),
  });
  if (!claimed) return null;
  try {
    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName,
      title: postTitle(date),
      postData: { date },
      textFallback: {
        text: `Today's Alibi case: ${caseForDate(date).title}. Open this post in the Reddit app or on new Reddit to play.`,
      },
    });
    await redis.set(K.post(date), post.id);
    await ensurePinnedComment(post.id, date);
    return { postId: post.id, created: true };
  } catch (e) {
    await redis.del(K.post(date));
    throw e;
  }
}

const PIN_TEXT = (date: string) =>
  [
    `🕵️ **Detectives' lounge for Alibi #${dayNumber(date)}**`,
    '',
    'Share your result as a reply to this comment (the game does it for you with "Comment my result").',
    "Then tell everyone how you cracked it: which clue was the key? Put suspect names in spoiler tags like >!this!< so you don't ruin it for others.",
  ].join('\n');

/**
 * The one app comment on a case post, pinned to the top. Player results are
 * posted as replies to it, never as top-level comments (Devvit rules).
 */
export async function ensurePinnedComment(
  postId: `t3_${string}`,
  date: string
): Promise<string | null> {
  const key = K.pin(postId);
  const existing = await redis.get(key);
  if (existing && existing !== 'pending') return existing;
  const claimed = await redis.set(key, 'pending', {
    nx: true,
    expiration: new Date(Date.now() + 60_000),
  });
  if (!claimed) return null;
  try {
    const comment = await reddit.submitComment({
      id: postId,
      text: PIN_TEXT(date),
      runAs: 'APP',
    });
    try {
      await comment.distinguish(true);
    } catch (e) {
      console.warn('Could not pin the lounge comment:', e);
    }
    await redis.set(key, comment.id);
    return comment.id;
  } catch (e) {
    await redis.del(key);
    console.error('Could not create the lounge comment:', e);
    return null;
  }
}

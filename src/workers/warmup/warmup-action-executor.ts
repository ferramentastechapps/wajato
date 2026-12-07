import type { MessageAction } from './warmup-persona';
import {
  executeEmojiAction,
  executeReactionAction,
  executeStatusAction,
  executeTextAction,
  type ActionContext,
  type ActionExecutionResult,
} from './execute-text-actions';
import {
  executeAudioAction,
  executeContactAction,
  executeImageAction,
  executeLocationAction,
  executePollAction,
  executeStickerAction,
} from './execute-media-actions';

export async function executeWarmupAction(
  action: MessageAction,
  ctx: ActionContext
): Promise<ActionExecutionResult> {
  switch (action) {
    case 'EMOJI':
      return executeEmojiAction(ctx);
    case 'REACTION':
      return ctx.logs.length > 0
        ? executeReactionAction(ctx)
        : executeTextAction(ctx);
    case 'STICKER':
      return executeStickerAction(ctx);
    case 'AUDIO':
      return executeAudioAction(ctx);
    case 'IMAGE':
      return executeImageAction(ctx);
    case 'LOCATION':
      return executeLocationAction(ctx);
    case 'POLL':
      return executePollAction(ctx);
    case 'CONTACT':
      return executeContactAction(ctx);
    case 'STATUS':
      return executeStatusAction(ctx);
    default:
      return executeTextAction(ctx);
  }
}

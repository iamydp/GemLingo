import {NativeModules, NativeEventEmitter} from 'react-native';
import {rawInference} from './translationService';

const {DebugServer} = NativeModules;
const emitter = new NativeEventEmitter(DebugServer);

let subscription: ReturnType<NativeEventEmitter['addListener']> | null = null;

function handleInferenceRequest(event: {requestId: string; prompt: string}) {
  const {requestId, prompt} = event;
  console.log(`[DebugServer] Inference request ${requestId}, prompt length: ${prompt.length}`);

  rawInference(prompt)
    .then(result => {
      DebugServer.sendInferenceResult(
        requestId,
        result.text,
        result.promptTokens,
        result.completionTokens,
      );
      console.log(`[DebugServer] Sent result for ${requestId}`);
    })
    .catch(err => {
      console.error(`[DebugServer] Inference failed for ${requestId}:`, err);
      DebugServer.sendInferenceResult(
        requestId,
        `[Error] ${err?.message || 'Inference failed'}`,
        0,
        0,
      );
    });
}

export async function startDebugServer(port: number): Promise<string> {
  // Start listening for inference requests
  if (!subscription) {
    subscription = emitter.addListener('onInferenceRequest', handleInferenceRequest);
  }
  const ip: string = await DebugServer.startServer(port);
  return ip;
}

export async function stopDebugServer(): Promise<void> {
  await DebugServer.stopServer();
  if (subscription) {
    subscription.remove();
    subscription = null;
  }
}

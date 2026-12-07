import {env, pipeline} from '@huggingface/transformers';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = '/models/';
env.backends.onnx.wasm.numThreads = 1;
env.useWasmCache = false;
env.backends.onnx.wasm.wasmPaths = {
  mjs:'/models/ort/ort-wasm-simd-threaded.mjs',
  wasm:'/models/ort/ort-wasm-simd-threaded.wasm',
};

self.onmessage = async ({data:{query, passages}}) => {
  try {
    const extractor = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', {device:'wasm', dtype:'q8'});
    const options = {pooling:'mean', normalize:true, truncation:true, max_length:128};
    const catalog = (await extractor(passages.map(text => 'passage: '+text), options)).tolist();
    const [vector] = (await extractor('query: '+query, options)).tolist();
    const scores = catalog.map(row => row.reduce((sum, value, index) => sum + value * vector[index], 0));
    self.postMessage({scores});
  } catch {
    self.postMessage({unavailable:true});
  }
};

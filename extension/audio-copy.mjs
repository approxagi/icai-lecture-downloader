import {Input,MP4,Output,Mp4OutputFormat,BufferTarget,EncodedAudioPacketSource,EncodedPacketSink} from './mediabunny.mjs';
export async function audioCopy(source,onProgress=()=>{}) {
 const input=new Input({source,formats:[MP4]});
 try {
  const track=await input.getPrimaryAudioTrack();
  if(!track)throw Error('No audio track found.');
  const codec=await track.getCodec();
  if(codec!=='aac')throw Error('Audio codec is '+codec+'; only lossless AAC extraction is supported.');
  const config=await track.getDecoderConfig();
  if(!config)throw Error('Audio decoder configuration unavailable.');
  const duration=await input.computeDuration();
  const target=new BufferTarget();
  const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target});
  const audio=new EncodedAudioPacketSource('aac');output.addAudioTrack(audio);
  await output.start();let count=0,bytes=0;
  for await(const packet of new EncodedPacketSink(track).packets()){
   bytes+=packet.byteLength;if(bytes>190000000)throw Error('Audio exceeds safe NotebookLM upload size; use a shorter source.');
   await audio.add(packet,count++===0?{decoderConfig:config}:undefined);
   if(count%2000===0)onProgress(Math.min(0.99,(packet.timestamp+packet.duration)/duration));
  }
  if(!count)throw Error('No audio packets found.');
  await output.finalize();if(target.buffer.byteLength>=200000000)throw Error('Audio exceeds 200 MB.');
  return {buffer:target.buffer,codec,duration,count};
 }finally{input.dispose();}
}
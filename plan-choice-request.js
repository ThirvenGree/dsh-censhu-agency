// Use only the exact candidate delivered to this turn, never silently read a newer one.
export function planChoiceRequest(args,offered=[]){
 if(!['adopt','dismiss'].includes(args.action))throw Error('意向选择无效');
 if(typeof args.id!=='string'||!Number.isInteger(args.revision))throw Error('请提供本轮候选的 id 和 revision');
 const row=offered.find(x=>x.id===args.id&&x.revision===args.revision);
 const generatedAt=args.generatedAt??row?.generatedAt;
 if(!Number.isSafeInteger(generatedAt))throw Error('缺少候选 generatedAt；请读取本轮意向版本后再选择');
 if(row&&args.generatedAt!==undefined&&args.generatedAt!==row.generatedAt)throw Error('候选生成时间与本轮资料不一致，请重新核对');
 return {id:args.id,revision:args.revision,generatedAt,decision:args.action};
}

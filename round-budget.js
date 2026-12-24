// A runaway-loop guard, not a schedule or a target for the character.
export const SAFE_DAILY_ROUNDS=240;
export const needsRecoveryDecision=state=>Boolean(state.runtimeRecovery?.id&&state.recoveryDecision?.recoveryId!==state.runtimeRecovery.id);
export function roundStatus(state,day){
 const current=state.rounds?.day===day?state.rounds:{};
 return {day,count:current.count||0,recoveryCount:current.recoveryCount||0,limit:SAFE_DAILY_ROUNDS,mode:'model',recoveryExempt:true};
}
export function chargeRound(state,day,recovery){
 const current=roundStatus(state,day);
 state.rounds={day,count:current.count+(recovery?0:1),recoveryCount:current.recoveryCount+(recovery?1:0)};
 return state.rounds;
}

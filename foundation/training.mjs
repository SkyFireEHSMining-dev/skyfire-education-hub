// Original fictional workflow slice derived from Education v0.7 course.js.
// The full Learning Lab and its published versions remain separate.
const lessons=[
  {id:"visibility",title:"Recognize mobile equipment interaction hazards",objective:"Identify uncertain visibility and maintain separation.",text:"Large mobile equipment has areas the operator cannot directly see. Size, cab position, terrain, dust and lighting can affect visibility. A stopped truck is not proof that a pedestrian is safe to approach.",scenario:"A worker needs to speak with a haul truck operator from a designated safe location. The worker has not confirmed the operator knows they are there.",practice:{prompt:"What is the unresolved risk?",options:["The truck's size prevents all movement.","The operator may not know where the worker is, and the machine could move.","A stationary truck is safe to approach."],correct:1,explanation:"Do not infer visibility or safe access from the appearance of the vehicle. Maintain separation and follow the approved site procedure."}},
  {id:"communication",title:"Communicate and separate",objective:"Distinguish acknowledgment from authorization and recognize physical separation controls.",text:"Effective communication is a two-way process. A successful transmission does not establish that the receiver understood the request. Safe separation also depends on barriers, traffic routes, designated safe areas and controlling access.",scenario:"A driver acknowledges a radio request, but has not confirmed the requested access.",practice:{prompt:"What information remains unresolved?",options:["Whether the required clearance has been established under the site procedure.","Whether equipment can ever be operated by radio.","The worker's personal preference."],correct:0,explanation:"An acknowledgment is not necessarily clearance. Resolve uncertainty while remaining in a safe location."}},
  {id:"conditions",title:"Reassess changing conditions",objective:"Recognize a change and identify appropriate reporting and verification.",text:"Surface and underground travel conditions can change during a shift. Dust, restricted sight distance, traffic congestion and equipment conditions can affect whether work can continue safely.",scenario:"A previously designated pedestrian route is obstructed. A coworker proposes a shortcut through a mobile-equipment area.",practice:{prompt:"Which response best addresses the change?",options:["Continue as planned because the route was clear earlier.","Take the alternate route without checking traffic.","Remain separated, report the changed condition and verify an approved alternative."],correct:2,explanation:"A change requires reassessment; a shortcut is not automatically an approved route. Follow the mine's procedure."}}
];
const exam=[
 {id:"q1",objective:"visibility",critical:true,prompt:"You are near a designated staging area when a service truck approaches. Its driver has not acknowledged your request to cross. What should you do?",options:["Cross quickly before the truck arrives.","Remain in the safe staging area until the required clearance is confirmed.","Wave and assume the driver sees you."],correct:1,explanation:"Maintain separation while communication is unresolved."},
 {id:"q2",objective:"visibility",critical:false,prompt:"A light vehicle is parked in an area the haul truck operator cannot verify is clear. What is the important hazard?",options:["Potential struck-by or collision from limited visibility.","The light vehicle's color alone.","Only a problem if the haul truck is already moving."],correct:0,explanation:"Visibility and movement can be uncertain."},
 {id:"q3",objective:"conditions",critical:true,prompt:"During an approved pre-use check, a required safety device is defective. What is the safest approach?",options:["Operate slowly until lunch.","Follow the site's defect reporting and equipment control procedure before service.","Tell another worker and operate as usual."],correct:1,explanation:"Required controls must be addressed through the authorized process."},
 {id:"q4",objective:"communication",critical:true,prompt:"You receive an unclear radio response to a request for access. What next?",options:["Confirm the response from a safe location before proceeding.","Proceed because any reply is approval.","Ask another pedestrian to go first."],correct:0,explanation:"Clarification prevents an uncontrolled access decision."},
 {id:"q5",objective:"conditions",critical:false,prompt:"A familiar travel route is unexpectedly blocked. What best demonstrates adaptive judgment?",options:["Use the shortest available path regardless of controls.","Continue until you reach the blockage.","Stay clear, verify an approved alternate route and communicate the condition."],correct:2,explanation:"Safe transfer requires reassessing the situation."}
];
const criteria=[
 {id:"recognition",label:"Recognizes equipment interaction and visibility uncertainty"},
 {id:"separation",label:"Maintains required physical separation and follows site controls"},
 {id:"communication",label:"Confirms instructions and escalates unresolved uncertainty"},
 {id:"reassess",label:"Explains how changing conditions were addressed and verified"}
];
export const course={id:"powered-haulage-foundation",version:1,title:"Powered Haulage Safety — foundation exercise",duration:"8–12 min (illustrative)",tags:["Surface mine awareness","Fictional workflow exercise"],scope:"Three-objective practice slice from v0.7, not full training or equipment authorization. The mine's approved procedures and training plan govern actual work.",lessons,exam,criteria,sources:[
 {title:"MSHA: Powered Haulage Equipment Safety Guidance",url:"https://www.msha.gov/sites/default/files/events/Powered%20Haulage%20Guidance.pdf"},
 {title:"NIOSH: Mining and Machinery Struck-by Injuries",url:"https://www.cdc.gov/niosh/mining/topics/machinery-struck-by-injuries.html"}
]};
export function publicCourse(snapshot=course){
 const {lessons,exam,...rest}=snapshot;
 return {...rest,lessons:lessons.map(({practice,...l})=>({...l,practice:{prompt:practice.prompt,options:practice.options}})),exam:exam.map(({correct,explanation,...q})=>q)};
}
export function scoreExam(snapshot,answers,threshold){
 if(!answers||typeof answers!=="object"||Array.isArray(answers)||Object.keys(answers).length!==snapshot.exam.length||!snapshot.exam.every(q=>Number.isInteger(answers[q.id])&&answers[q.id]>=0&&answers[q.id]<q.options.length))throw Error("Answer every assessment item.");
 const items=snapshot.exam.map(q=>({id:q.id,objective:q.objective,prompt:q.prompt,selected:answers[q.id],selectedText:q.options[answers[q.id]],expected:q.options[q.correct],correct:answers[q.id]===q.correct,critical:q.critical,explanation:q.explanation}));
 const percent=100*items.filter(q=>q.correct).length/items.length,criticalPassed=items.every(q=>!q.critical||q.correct);
 return {percent,criticalPassed,passed:percent>=threshold&&criticalPassed,items};
}
export const today=()=>new Date().toISOString().slice(0,10);
export function datePlus(date,days){
 const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
export function recordValidity(record,asOf=today()){
 if(record.revoked_at)return "Revoked";
 if(record.valid_until<asOf)return "Expired";
 return "Current";
}
export function recordEvent(record,kind,at){
 return {schema:"skyfire.training-record.v1",eventId:record.event_id,kind,occurredAt:at,source:"skyfire-education",organizationId:record.org_id,siteId:record.site_id,personId:record.worker_id,recordId:record.id,revision:record.revision,courseId:record.course_id,courseVersion:record.course_version,issuedAt:record.issued_at,validUntil:record.valid_until,revokedAt:record.revoked_at??null,evidenceType:"demo-training-record",authorization:false};
}

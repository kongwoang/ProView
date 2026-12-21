"""Generate original project briefs for the isolated classroom (ReportLab)."""
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas

out = Path(__file__).resolve().parents[2] / 'apps/api/prisma/assets/classroom'
out.mkdir(parents=True, exist_ok=True)
projects = {
 'active': ('IT3120E', [
 ('Campus Resource Booking','Students often arrive at a project room only to find a second group holding the same slot. The proposed service keeps one shared schedule for room owners and student teams.',
 'The booking service checks the room calendar and inserts one confirmed reservation in a transaction. Two intervals overlap only when each starts before the other ends.',
 'Reserve B204 from 09:00 to 10:00 twice. Exactly one request succeeds. A second booking that starts at 10:00 remains valid.',
 'Show the next free interval when another team gets the requested slot. Keep the original room and date selected.'),
 ('Library Study Planner','Groups need a quiet space for revision. The planner turns a shared study goal into a sequence of sessions that all members can attend.',
 'Members mark free intervals in a weekly calendar. The planner intersects those intervals and ranks available rooms by capacity and distance.',
 'A group of six must never see a room with four seats. If no shared time exists, show the nearest alternatives and the missing participants.',
 'Allow a member to withdraw availability after a session is suggested and ask the group to confirm a new time.'),
 ('Community Volunteering Portal','Student clubs need to fill short shifts without assigning the same volunteer to simultaneous events.',
 'Each shift has a capacity and a waiting list. Cancelling an accepted place offers it to the first eligible volunteer.',
 'Submit two requests for the last place. Only one is accepted. The other request joins the waiting list once.',
 'Notify a coordinator when a replacement has not confirmed by the start of a shift.'),
 ('Laboratory Inventory','Teaching assistants need to know which instrument kits are ready to lend to a class.',
 'Check each kit by scanning the equipment labels. A kit is available only if every required component is present and passes inspection.',
 'Return a kit with a missing probe. The system records the return while keeping the kit unavailable.',
 'Separate repair history from loans so that a replacement part keeps its own service record.')]),
 'past': ('IT3120E', [
 ('Peer Tutoring Exchange','Students can request a tutoring session for a single topic and match their availability with volunteer tutors.',
 'A request names a topic, a preferred window and a capacity. A tutor can accept only a topic they are registered to teach.',
 'Try overlapping sessions with the same tutor. Reject the second and preserve the first booking.',
 'Collect anonymous feedback after the tutor confirms attendance.'),
 ('Reading Room Access','A reading room tracks occupancy without retaining individual visit histories.',
 'An entry increases the room count and a matching exit decreases it. Duplicate scans are ignored.',
 'An exit at zero must leave the count unchanged and display a correction prompt.',
 'Allow a librarian to perform and audit a manual recount.')]),
 'database': ('IT4043E', [
 ('Bicycle Rental Ledger','A campus bicycle fleet needs a reliable answer to two questions. Who has a bike now, and which dock can accept its return?',
 'Keep Bicycle, Dock and Trip in separate tables. A partial unique index on the bicycle key for open trips prevents two simultaneous hires. Closing a trip and assigning its dock share a transaction.',
 'Two users unlock bike 42 at the same time. Only one open trip is created. Returning to a full dock leaves the trip open and suggests another nearby dock.',
 'Repeat the return after a simulated network retry. The original trip ends only once, and the receipt preserves the first return time.'),
 ('Canteen Order Ledger','Canteen staff need to reconcile advance orders, payments and meals collected at several counters.',
 'A receipt contains immutable line prices. The menu can change without altering the amount paid for an existing order.',
 'Change a menu price after checkout. Reprinting the receipt must show the original total.',
 'Index open orders by pickup slot and measure the effect at lunch time.'),
 ('Student Club Accounts','Club treasurers require traceable records for reimbursements and grants.',
 'Each entry contains balanced debit and credit lines. A correction reverses the original entry and records a replacement.',
 'Reject a one-sided transfer without changing the account balance.',
 'Add an expense summary by project and month.'),
 ('Research Sample Index','The laboratory needs a searchable index of teaching collections.',
 'Use a stable accession key for each record and separate its classification history.',
 'Reclassifying an item leaves its previous catalog references intact.',
 'Support bulk validation of imported labels.')]),
 'web': ('IT4868E', [
 ('Campus Lost and Found','Students report missing items and contact the service desk without posting personal contact details publicly.',
 'A public listing shows category, location and a time window. Claimants supply identifying details privately to a desk officer.',
 'A search for lost keys matches the category and building. The private description stays hidden from the public listing.',
 'Let the reporting student attach a photograph and remove identifying metadata before publication.'),
 ('Accessible Campus Map','Campus visitors need accessible routes between buildings during maintenance.',
 'Paths are represented as directed edges with accessibility and closure flags. Route search excludes closed paths.',
 'Closing a ramp removes every route that depends on it and presents the next accessible entrance.',
 'Show distance and estimated travel time alongside the map.'),
 ('Workshop Sign-up','Clubs publish practical workshops and manage places through a web form.',
 'Reserve each place for a short interval until a participant confirms the registration.',
 'An expired hold returns exactly one place to the public count.',
 'Add a calendar export after confirmation.'),
 ('Student Exchange Board','Students share spare course materials through a moderated bulletin board.',
 'Owners list items and approve one request per available copy.',
 'A closed listing must disappear from the open request queue.',
 'Allow members to subscribe to new listings by course.')])
}
def paragraph(c, text, y, width=469, size=12, leading=18):
    c.setFont('Helvetica',size)
    for line in simpleSplit(text,'Helvetica',size,width):
        c.drawString(61,y,line)
        y -= leading
    return y
navy,teal,ink,muted=map(HexColor,['#142E48','#007968','#233D50','#4F6B78'])
def brief(key,course,group,stage,version,project):
    title,summary,design,validation,change=project
    c=Canvas(str(out/(key+'.pdf')),pagesize=A4,invariant=1)
    c.setTitle(title+' | '+stage+' v'+str(version))
    c.setAuthor('ProView classroom')
    c.setFillColor(teal); c.rect(0,827,595.3,15,fill=1,stroke=0)
    c.setFont('Helvetica-Bold',10); c.drawString(60,773,course+'   /   TEAM '+group.upper())
    c.drawRightString(535,773,stage.upper()+'     V'+str(version))
    c.setFillColor(navy); c.setFont('Helvetica-Bold',26)
    assert c.stringWidth(title,'Helvetica-Bold',26)<475
    c.drawString(60,711,title)
    c.setFillColor(ink); y=paragraph(c,summary,677)
    y-=27
    for n,h,content in [('01','Proposed design',design),('02','Acceptance test',validation),('03','Revision notes' if version>1 else 'Next iteration',change if version==1 else 'This version adds a recovery scenario. '+change)]:
        c.setFillColor(HexColor('#CADBDF')); c.rect(60,y,475,1,fill=1,stroke=0)
        c.setFillColor(teal); c.setFont('Helvetica-Bold',11); c.drawString(61,y-32,n)
        c.setFillColor(navy); c.setFont('Helvetica-Bold',16); c.drawString(90,y-33,h)
        c.setFillColor(ink); y=paragraph(c,content,y-60)-24
    assert y>108
    c.setFillColor(muted); c.setFont('Helvetica',10)
    c.drawString(60,50,'ProView   /   Classroom sample     '+course)
    c.drawRightString(535,50,'1 / 1'); c.showPage(); c.save()

for cohort,items in {'active':[(1,1,2),(2,1,1),(3,1,1),(4,1,1),(1,2,2),(2,2,1)],'past':[(1,2,1),(2,2,1)],'database':[(1,2,2),(2,2,1),(3,1,1)],'web':[(1,1,1),(2,1,1),(3,1,1),(4,1,1)]}.items():
    code,details=projects[cohort]
    for group,stage,count in items:
        for v in range(1,count+1):
            brief(f'{cohort}-group-{group}-submission-{stage}-v{v}',code,['Orbit','Atlas','Nova','Prism'][group-1],['Proposal','Final Report'][stage-1],v,details[group-1])
import json
(out/'projects.json').write_text(json.dumps({c:[{'title':p[0], 'summary':p[1]} for p in details] for c,(_,details) in projects.items()},indent=2)+'\n')

#include "bete/brain.hpp"
#include <algorithm>
#include <cassert>
#include <iostream>
#include <string>
#include <vector>
using namespace bete::brain;
namespace {
Event note(const std::string& id, double u, const std::string& duration) {
    Event e; e.id=id; e.kind="note"; e.u=u; e.v=0.0;
    e.candidates.push_back({Rational::parse(duration),0.95,"direct",duration});
    return e;
}
void test_rational() {
    assert(Rational::parse("6/8") == Rational(3,4));
    assert(Rational::parse("1.5") == Rational(3,2));
    assert(Rational::parse("0.125") == Rational(1,8));
    assert(Rational(1,6).add(Rational(1,3)) == Rational(1,2));
    assert(Rational(7,8).sub(Rational(1,4)) == Rational(5,8));
    assert(Rational(3,4).mul(Rational(2,3)) == Rational(1,2));
    assert(Rational(1,3).div(Rational(2,3)) == Rational(1,2));
}
void test_exact_rhythm() {
    std::vector<Event> events{note("a",10,"1/4"),note("b",20,"1/4"),note("c",30,"1/4"),note("d",40,"1/4")};
    const auto r=run_rhythm_dp(events,Rational(4,4));
    assert(r.status=="resolved_unique" && r.valid_count==1 && r.solutions.size()==1);
    assert(r.solutions.front().events.size()==4);
    assert(r.solutions.front().events[3].onset==Rational(3,4));
    assert(r.solutions.front().events[3].duration==Rational(1,4));
}
void test_implicit_triplet() {
    std::vector<Event> events{note("q1",10,"1/4"),note("q2",20,"1/4"),note("q3",30,"1/4")};
    for(int i=0;i<3;++i){Event e=note("t"+std::to_string(i+1),40+i*5,"1/8");e.beam_group="beam-triplet";e.beam_count=1;events.push_back(e);}
    RhythmOptions opts;opts.allow_implicit_tuplets=true;
    const auto r=run_rhythm_dp(events,Rational(1,1),opts);
    assert(r.valid_count>0);
    const auto it=std::find_if(r.solutions.begin(),r.solutions.end(),[](const auto& s){return s.events.size()==6&&s.events[3].tuplet=="3:2";});
    assert(it!=r.solutions.end());
    assert(it->events[3].duration==Rational(1,12));
    assert(it->events[4].duration==Rational(1,12));
    assert(it->events[5].duration==Rational(1,12));
}
void test_probe_repair() {
    Measure m;m.id="fill-flip";m.meter_num=4;m.meter_den=4;
    m.events={note("n1",10,"1/4"),note("n2",20,"1/2"),note("n3",30,"1/4"),note("n4",40,"1/4")};
    MeasureOptions opts;opts.probe=[](const ProbeQuery& q){return ProbeAnswer{q.event_id=="n2"&&q.hypothesis=="fill_flip",0.92};};
    const auto r=solve_measure(m,opts);
    assert(r.verdict=="resolved_by_constraint"&&!r.solutions.empty());
    assert(r.solutions.front().events[1].duration==Rational(1,4));
}
void test_pitch_and_ties() {
    PitchTracker tracker("treble","C");PitchMeasure first;first.id="p1";
    NoteInput a;a.id="a";a.u=10;a.v=1.5;a.chord_id="ch1";a.accidental=Accidental{"sharp",{"sharp","natural"}};
    NoteInput b;b.id="b";b.u=11.2;b.v=1.0;b.chord_id="ch1";
    NoteInput c;c.id="c";c.u=25;c.v=1.5;c.tie_to_next=true;c.tie_id="t1";
    first.notes={a,b,c};const auto r1=tracker.resolve_measure(first);
    assert(r1.notes.size()==3&&r1.notes[0].letter=='F'&&r1.notes[0].octave==4);
    assert(!r1.notes[0].certain&&!r1.notes[2].certain);
    auto mids=r1.notes[2].candidate_midis;std::sort(mids.begin(),mids.end());
    assert((mids==std::vector<int>{65,66}));
    PitchTracker tracker2("treble","C");PitchMeasure source;source.id="source";
    NoteInput tied;tied.id="n1";tied.u=10;tied.v=1.5;tied.accidental=Accidental{"sharp",{}};tied.tie_to_next=true;tied.tie_id="tie-1";
    source.notes.push_back(tied);assert(tracker2.resolve_measure(source).notes.front().certain);
    PitchMeasure empty;empty.id="empty";const auto e=tracker2.resolve_measure(empty);
    assert(e.status=="review_required"&&e.tie_events.front().status=="broken_by_empty_measure");
}
}
int main(){test_rational();test_exact_rhythm();test_implicit_triplet();test_probe_repair();test_pitch_and_ties();std::cout<<"All Bete C++17 brain tests passed.\\n";return 0;}

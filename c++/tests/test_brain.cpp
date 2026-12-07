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

void test_mathematically_proven_fill() {
    Measure m; m.id = "fill-math";
    Event last; last.id = "n4"; last.u = 40;
    last.candidates = {{Rational(1,4),0.5,"direct","quarter"},
                       {Rational(1,2),0.5,"direct","half"}};
    m.events = {note("n1",10,"1/4"),note("n2",20,"1/4"),
                note("n3",30,"1/4"),last};
    const auto r = solve_measure(m);
    assert(r.verdict == "proven");
    assert(r.solutions.front().events[3].duration == Rational(1,4));
}
void test_confirmed_predicted_dot() {
    Measure m; m.id = "predicted-dot";
    Event n4 = note("n4",40,"1/8"); n4.beam_group = "b1"; n4.beam_count = 1;
    Event n5 = note("n5",45,"1/16"); n5.beam_group = "b1"; n5.beam_count = 2;
    m.events = {note("n1",10,"1/4"),note("n2",20,"1/4"),
                note("n3",30,"1/4"),n4,n5};
    MeasureOptions opts;
    opts.probe = [](const ProbeQuery& q) {
        return ProbeAnswer{q.event_id == "n4" && q.hypothesis == "dot_pred", 0.96};
    };
    const auto r = solve_measure(m,opts);
    assert(r.verdict == "resolved_by_constraint");
    assert(r.solutions.front().events[3].duration == Rational(3,16));
    assert(r.solutions.front().events[4].duration == Rational(1,16));
}
void test_rejected_repairs_are_contradiction() {
    Measure m; m.id = "rejected-repairs";
    m.events = {note("n1",10,"1/4"),note("n2",20,"1/2"),
                note("n3",30,"1/4"),note("n4",40,"1/4")};
    MeasureOptions opts; opts.probe = [](const ProbeQuery&) {
        return ProbeAnswer{false,0.95};
    };
    const auto r = solve_measure(m,opts);
    assert(r.verdict == "contradiction_confirmed");
    assert(r.raw_sum == Rational(5,4));
    assert(!r.probes.empty());
    assert(std::all_of(r.probes.begin(),r.probes.end(),[](const ProbeQuery& q) {
        return q.answered && !q.confirmed;
    }));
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
    const auto confirmed = std::find_if(r.probes.begin(),r.probes.end(),[](const ProbeQuery& q) {
        return q.event_id=="n2" && q.hypothesis=="fill_flip";
    });
    assert(confirmed!=r.probes.end() && confirmed->answered && confirmed->confirmed);
}



void test_direct_ambiguity_queries() {
    Measure m; m.id = "direct-ambiguous";
    Event a; a.id = "amb-a"; a.u = 10;
    a.candidates = {{Rational(1,2),0.8,"direct","half"},
                    {Rational(1,4),0.7,"fill_flip","quarter"}};
    Event b; b.id = "amb-b"; b.u = 20;
    b.candidates = {{Rational(1,2),0.8,"direct","half"},
                    {Rational(3,4),0.7,"dot_pred","dotted-half"}};
    m.events = {a,b};
    const auto r = solve_measure(m);
    assert(r.verdict == "ambiguous");
    assert(r.valid_count == 2);
    assert(!r.probes.empty());
}
void test_strong_unclaimed_ink_blocks_level_zero_proof() {
    Measure m; m.id = "strong-unclaimed";
    m.events = {note("q1",10,"1/4"),note("q2",20,"1/4"),
                note("q3",30,"1/4"),note("q4",40,"1/4")};
    Event evidence; evidence.id = "unclaimed-strong-rest";
    evidence.strong_rest = true; evidence.u = 50;
    m.unclaimed.push_back(evidence);
    const auto r = solve_measure(m);
    assert(r.verdict != "proven");
    assert(r.verdict == "resolved_by_constraint" || r.verdict == "ambiguous");
}

void test_system_anchors() {
    Event a; a.id = "anchor-a";
    a.candidates = {{Rational(1,4), 0.9, "direct", "quarter"},
                    {Rational(1,2), 0.9, "direct", "half"}};
    Event b; b.id = "anchor-b";
    b.candidates = {{Rational(1,2), 0.9, "direct", "half"},
                    {Rational(1,4), 0.9, "direct", "quarter"}};
    RhythmOptions opts; opts.limit = 8;
    const auto unanchored = run_rhythm_dp({a,b}, Rational(3,4), opts);
    assert(unanchored.valid_count == 2);
    opts.system_anchors["anchor-b"] = Rational(1,2);
    const auto anchored = run_rhythm_dp({a,b}, Rational(3,4), opts);
    assert(anchored.valid_count == 2 && !anchored.solutions.empty());
    assert(anchored.solutions.front().events[0].duration == Rational(1,2));
    assert(anchored.solutions.front().events[1].onset == Rational(1,2));
}

void test_polyphonic_measure() {
    Measure m; m.id = "polyphonic"; m.meter_num = 4; m.meter_den = 4;
    Event u1 = note("u1", 10, "1/4"); u1.direction = "up";
    Event d1 = note("d1", 10, "1/2"); d1.direction = "down";
    Event u2 = note("u2", 20, "1/4"); u2.direction = "up";
    Event u3 = note("u3", 30, "1/4"); u3.direction = "up";
    Event d2 = note("d2", 30, "1/2"); d2.direction = "down";
    Event u4 = note("u4", 40, "1/4"); u4.direction = "up";
    m.events = {u1, d1, u2, u3, d2, u4};
    const auto r = solve_measure(m);
    assert(r.verdict == "proven_polyphonic");
    assert(r.level == 2 && r.voices.size() == 2);
    assert(r.voices[0].voice_id == "voice1_up" && r.voices[0].valid_count == 1);
    assert(r.voices[1].voice_id == "voice2_down" && r.voices[1].valid_count == 1);
}
void test_score_anacrusis_and_pitch() {
    Measure first; first.id = "pickup";
    first.events = {note("pickup-note", 10, "1/4")};
    Measure last; last.id = "closing";
    last.events = {note("closing-note", 10, "3/4")};
    const auto anacrusis = solve_score({first, last});
    assert(anacrusis.size() == 2);
    assert(anacrusis[0].rhythm.verdict == "proven_anacrusis");
    assert(anacrusis[1].rhythm.verdict == "proven_closing_anacrusis");

    Measure m1; m1.id = "pitch-source";
    m1.events = {note("r1",1,"1/4"),note("r2",2,"1/4"),note("r3",3,"1/4"),note("r4",4,"1/4")};
    NoteInput source; source.id = "source-F"; source.u = 10; source.v = 1.5;
    source.accidental = Accidental{"sharp",{}};
    source.tie_to_next = true; source.tie_id = "tie-score";
    m1.notes.push_back(source);

    Measure m2; m2.id = "pitch-target";
    m2.events = {note("s1",1,"1/4"),note("s2",2,"1/4"),note("s3",3,"1/4"),note("s4",4,"1/4")};
    NoteInput target; target.id = "target-F"; target.u = 10; target.v = 1.5;
    target.tie_from_previous = true; target.tie_id = "tie-score";
    m2.notes.push_back(target);

    const auto score = solve_score({m1,m2});
    assert(score.size() == 2);
    assert(score[0].pitch.notes.size() == 1 && score[0].pitch.notes[0].certain);
    assert(score[1].pitch.notes.size() == 1);
    assert(score[1].pitch.notes[0].tie_status == "continued");
    assert(score[1].pitch.notes[0].alteration == 1);
}
void test_false_barline_merge() {
    Measure a; a.id = "false-bar-a"; a.events = {note("a1", 10, "1/4")};
    Measure b; b.id = "false-bar-b"; b.events = {note("b1", 10, "3/4")};
    Measure c; c.id = "false-bar-c";
    c.events = {note("c1",1,"1/4"),note("c2",2,"1/4"),note("c3",3,"1/4"),note("c4",4,"1/4")};
    const auto score = solve_score({a,b,c});
    assert(score[0].rhythm.verdict == "false_barline_merge_next");
    assert(score[1].rhythm.verdict == "false_barline_merge_prev");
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
int main(){test_rational();test_exact_rhythm();test_mathematically_proven_fill();test_confirmed_predicted_dot();test_implicit_triplet();test_rejected_repairs_are_contradiction();test_probe_repair();test_polyphonic_measure();test_score_anacrusis_and_pitch();test_false_barline_merge();test_direct_ambiguity_queries();test_strong_unclaimed_ink_blocks_level_zero_proof();test_system_anchors();test_pitch_and_ties();std::cout<<"All Bete C++17 brain tests passed.\\n";return 0;}

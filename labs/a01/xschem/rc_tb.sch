v {xschem version=3.4.4 file_version=1.2}
G {}
K {}
V {}
S {}
E {}
T {A01: RC low-pass, tau = RC = 1 us, f3dB = 159 kHz} -220 -260 0 0 0.4 0.4 {}
N -200 -80 -200 -30 {lab=in}
N -200 -80 -130 -80 {lab=in}
N -70 -80 0 -80 {lab=out}
N 0 -80 0 -30 {lab=out}
N -200 30 -200 80 {lab=0}
N -200 80 0 80 {lab=0}
N 0 30 0 80 {lab=0}
C {vsource.sym} -200 0 0 0 {name=V1 value="DC 0 AC 1 PULSE(0 1 0 1n 1n 20u 40u)" savecurrent=false}
C {res.sym} -100 -80 1 0 {name=R1 value=1k footprint=1206 device=resistor m=1}
C {capa.sym} 0 0 0 0 {name=C1 m=1 value=1n footprint=1206 device="ceramic capacitor"}
C {gnd.sym} -100 80 0 0 {name=l1 lab=0}
C {lab_pin.sym} -200 -80 0 0 {name=p1 sig_type=std_logic lab=in}
C {lab_pin.sym} 0 -80 0 1 {name=p2 sig_type=std_logic lab=out}
C {code_shown.sym} 120 -200 0 0 {name=sim only_toplevel=false value="
.control
tran 10n 10u
meas tran t63 when v(out)=0.6321 rise=1
echo RESULT rc_tau $&t63
if $?batchmode = 0
  plot v(in) v(out)
end
ac dec 50 10 100meg
meas ac f3db when vdb(out)=-3.0103 fall=1
echo RESULT rc_f3db $&f3db
if $?batchmode = 0
  plot vdb(out) xlog
end
.endc
"}

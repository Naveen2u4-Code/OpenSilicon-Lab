module led_cmd
  (input  clk,
   input  rst,
   input  [7:0] rx_data,
   input  rx_valid,
   input  tx_ready,
   output [7:0] tx_data,
   output tx_valid,
   output [1:0] leds);
  reg [12:0] r;
  reg [12:0] r_next;
  wire [12:0] n185_o;
  wire [1:0] n189_o;
  wire n195_o;
  wire n199_o;
  wire [1:0] n204_o;
  wire n205_o;
  wire n206_o;
  wire [7:0] n207_o;
  wire [2:0] n208_o;
  wire [1:0] n209_o;
  wire [1:0] n210_o;
  wire n211_o;
  wire n212_o;
  wire [7:0] n213_o;
  wire [2:0] n214_o;
  wire [2:0] n215_o;
  wire [2:0] n216_o;
  wire [7:0] n217_o;
  wire [7:0] n218_o;
  wire n220_o;
  wire n224_o;
  wire n225_o;
  wire [1:0] n227_o;
  wire n232_o;
  wire n233_o;
  wire [1:0] n235_o;
  wire n240_o;
  wire n241_o;
  wire n243_o;
  wire n246_o;
  wire [1:0] n247_o;
  wire [1:0] n251_o;
  wire [1:0] n252_o;
  wire [7:0] n253_o;
  wire [7:0] n254_o;
  wire [9:0] n255_o;
  wire [1:0] n256_o;
  wire [1:0] n257_o;
  wire [7:0] n258_o;
  wire [7:0] n259_o;
  wire [7:0] n260_o;
  wire [9:0] n261_o;
  wire [1:0] n262_o;
  wire [1:0] n263_o;
  wire [7:0] n264_o;
  wire [7:0] n265_o;
  wire [7:0] n266_o;
  wire [9:0] n267_o;
  wire [1:0] n268_o;
  wire [1:0] n269_o;
  wire [9:0] n270_o;
  wire [9:0] n271_o;
  wire n273_o;
  wire [1:0] n275_o;
  wire [1:0] n276_o;
  wire n278_o;
  wire [2:0] n279_o;
  wire [1:0] n280_o;
  reg [1:0] n282_o;
  wire n283_o;
  wire n284_o;
  reg n286_o;
  wire [1:0] n287_o;
  wire [1:0] n288_o;
  reg [1:0] n290_o;
  wire [7:0] n291_o;
  wire [7:0] n292_o;
  reg [7:0] n294_o;
  wire [7:0] n299_o;
  wire [1:0] n301_o;
  wire n303_o;
  wire n304_o;
  wire [1:0] n306_o;
  reg [12:0] n307_q;
  wire [12:0] n308_o;
  wire n309_o;
  wire n310_o;
  wire n311_o;
  wire n312_o;
  wire n313_o;
  wire n314_o;
  wire [1:0] n315_o;
  wire n316_o;
  wire n317_o;
  wire n318_o;
  wire n319_o;
  wire n320_o;
  wire n321_o;
  wire [1:0] n322_o;
  wire n323_o;
  wire n324_o;
  wire n325_o;
  wire n326_o;
  wire n327_o;
  wire n328_o;
  wire n329_o;
  wire n330_o;
  wire n331_o;
  wire [1:0] n332_o;
  assign tx_data = n299_o;
  assign tx_valid = n304_o;
  assign leds = n306_o;
  /* rtl/led_cmd.vhd:29:10  */
  always @*
    r = n307_q; // (isignal)
  initial
    r = 13'b0000000000000;
  /* rtl/led_cmd.vhd:29:13  */
  always @*
    r_next = n308_o; // (isignal)
  initial
    r_next = 13'b0000000000000;
  /* rtl/led_cmd.vhd:35:7  */
  assign n185_o = rst ? 13'b0000000000000 : r_next;
  /* rtl/led_cmd.vhd:46:12  */
  assign n189_o = r[1:0];
  /* rtl/led_cmd.vhd:51:22  */
  assign n195_o = rx_data == 8'b01010010;
  /* rtl/led_cmd.vhd:53:25  */
  assign n199_o = rx_data == 8'b01000111;
  /* rtl/led_cmd.vhd:53:11  */
  assign n204_o = n199_o ? 2'b01 : 2'b10;
  assign n205_o = r[2];
  /* rtl/led_cmd.vhd:53:11  */
  assign n206_o = n199_o ? 1'b1 : n205_o;
  /* rtl/led_cmd.vhd:53:11  */
  assign n207_o = n199_o ? 8'b01001011 : 8'b00111111;
  assign n208_o = {n206_o, n204_o};
  assign n209_o = n208_o[1:0];
  /* rtl/led_cmd.vhd:51:11  */
  assign n210_o = n195_o ? 2'b01 : n209_o;
  assign n211_o = n208_o[2];
  /* rtl/led_cmd.vhd:51:11  */
  assign n212_o = n195_o ? 1'b0 : n211_o;
  /* rtl/led_cmd.vhd:51:11  */
  assign n213_o = n195_o ? 8'b01001011 : n207_o;
  assign n214_o = {n212_o, n210_o};
  assign n215_o = r[2:0];
  /* rtl/led_cmd.vhd:48:9  */
  assign n216_o = rx_valid ? n214_o : n215_o;
  assign n217_o = r[12:5];
  /* rtl/led_cmd.vhd:48:9  */
  assign n218_o = rx_valid ? n213_o : n217_o;
  /* rtl/led_cmd.vhd:47:7  */
  assign n220_o = n189_o == 2'b00;
  /* rtl/led_cmd.vhd:64:22  */
  assign n224_o = rx_data == 8'b00110001;
  /* rtl/led_cmd.vhd:65:27  */
  assign n225_o = r[2];
  assign n227_o = r[4:3];
  /* rtl/led_cmd.vhd:66:25  */
  assign n232_o = rx_data == 8'b00110000;
  /* rtl/led_cmd.vhd:67:27  */
  assign n233_o = r[2];
  assign n235_o = r[4:3];
  /* rtl/led_cmd.vhd:68:25  */
  assign n240_o = rx_data == 8'b01010100;
  /* rtl/led_cmd.vhd:69:27  */
  assign n241_o = r[2];
  /* rtl/led_cmd.vhd:69:50  */
  assign n243_o = r[2];
  /* rtl/led_cmd.vhd:69:37  */
  assign n246_o = ~n325_o;
  assign n247_o = r[4:3];
  assign n251_o = r[4:3];
  /* rtl/led_cmd.vhd:68:11  */
  assign n252_o = n240_o ? n332_o : n251_o;
  assign n253_o = r[12:5];
  /* rtl/led_cmd.vhd:68:11  */
  assign n254_o = n240_o ? n253_o : 8'b00111111;
  assign n255_o = {n254_o, n252_o};
  assign n256_o = n255_o[1:0];
  /* rtl/led_cmd.vhd:66:11  */
  assign n257_o = n232_o ? n322_o : n256_o;
  assign n258_o = n255_o[9:2];
  assign n259_o = r[12:5];
  /* rtl/led_cmd.vhd:66:11  */
  assign n260_o = n232_o ? n259_o : n258_o;
  assign n261_o = {n260_o, n257_o};
  assign n262_o = n261_o[1:0];
  /* rtl/led_cmd.vhd:64:11  */
  assign n263_o = n224_o ? n315_o : n262_o;
  assign n264_o = n261_o[9:2];
  assign n265_o = r[12:5];
  /* rtl/led_cmd.vhd:64:11  */
  assign n266_o = n224_o ? n265_o : n264_o;
  assign n267_o = {n266_o, n263_o};
  assign n268_o = r[1:0];
  /* rtl/led_cmd.vhd:62:9  */
  assign n269_o = rx_valid ? 2'b10 : n268_o;
  assign n270_o = r[12:3];
  /* rtl/led_cmd.vhd:62:9  */
  assign n271_o = rx_valid ? n267_o : n270_o;
  /* rtl/led_cmd.vhd:61:7  */
  assign n273_o = n189_o == 2'b01;
  assign n275_o = r[1:0];
  /* rtl/led_cmd.vhd:76:9  */
  assign n276_o = tx_ready ? 2'b00 : n275_o;
  /* rtl/led_cmd.vhd:75:7  */
  assign n278_o = n189_o == 2'b10;
  assign n279_o = {n278_o, n273_o, n220_o};
  assign n280_o = n216_o[1:0];
  /* rtl/led_cmd.vhd:46:5  */
  always @*
    case (n279_o)
      3'b100: n282_o = n276_o;
      3'b010: n282_o = n269_o;
      3'b001: n282_o = n280_o;
      default: n282_o = 2'bX;
    endcase
  assign n283_o = n216_o[2];
  assign n284_o = r[2];
  /* rtl/led_cmd.vhd:46:5  */
  always @*
    case (n279_o)
      3'b100: n286_o = n284_o;
      3'b010: n286_o = n284_o;
      3'b001: n286_o = n283_o;
      default: n286_o = 1'bX;
    endcase
  assign n287_o = n271_o[1:0];
  assign n288_o = r[4:3];
  /* rtl/led_cmd.vhd:46:5  */
  always @*
    case (n279_o)
      3'b100: n290_o = n288_o;
      3'b010: n290_o = n287_o;
      3'b001: n290_o = n288_o;
      default: n290_o = 2'bX;
    endcase
  assign n291_o = n271_o[9:2];
  assign n292_o = r[12:5];
  /* rtl/led_cmd.vhd:46:5  */
  always @*
    case (n279_o)
      3'b100: n294_o = n292_o;
      3'b010: n294_o = n291_o;
      3'b001: n294_o = n218_o;
      default: n294_o = 8'bX;
    endcase
  /* rtl/led_cmd.vhd:82:17  */
  assign n299_o = r[12:5];
  /* rtl/led_cmd.vhd:83:26  */
  assign n301_o = r[1:0];
  /* rtl/led_cmd.vhd:83:32  */
  assign n303_o = n301_o == 2'b10;
  /* rtl/led_cmd.vhd:83:19  */
  assign n304_o = n303_o ? 1'b1 : 1'b0;
  /* rtl/led_cmd.vhd:84:17  */
  assign n306_o = r[4:3];
  /* rtl/led_cmd.vhd:34:5  */
  always @(posedge clk)
    n307_q <= n185_o;
  initial
    n307_q = 13'b0000000000000;
  /* rtl/led_cmd.vhd:34:5  */
  assign n308_o = {n294_o, n290_o, n286_o, n282_o};
  /* rtl/led_cmd.vhd:65:13  */
  assign n309_o = n225_o;
  /* rtl/led_cmd.vhd:65:13  */
  assign n310_o = ~n309_o;
  /* rtl/led_cmd.vhd:13:5  */
  assign n311_o = n227_o[0];
  /* rtl/led_cmd.vhd:65:13  */
  assign n312_o = n310_o ? 1'b1 : n311_o;
  assign n313_o = n227_o[1];
  /* rtl/led_cmd.vhd:65:13  */
  assign n314_o = n309_o ? 1'b1 : n313_o;
  assign n315_o = {n314_o, n312_o};
  /* rtl/led_cmd.vhd:67:13  */
  assign n316_o = n233_o;
  /* rtl/led_cmd.vhd:67:13  */
  assign n317_o = ~n316_o;
  /* rtl/led_cmd.vhd:43:3  */
  assign n318_o = n235_o[0];
  /* rtl/led_cmd.vhd:67:13  */
  assign n319_o = n317_o ? 1'b0 : n318_o;
  /* rtl/led_cmd.vhd:32:3  */
  assign n320_o = n235_o[1];
  /* rtl/led_cmd.vhd:67:13  */
  assign n321_o = n316_o ? 1'b0 : n320_o;
  assign n322_o = {n321_o, n319_o};
  /* rtl/led_cmd.vhd:67:27  */
  assign n323_o = r[3];
  /* rtl/led_cmd.vhd:67:13  */
  assign n324_o = r[4];
  /* rtl/led_cmd.vhd:69:47  */
  assign n325_o = n243_o ? n324_o : n323_o;
  /* rtl/led_cmd.vhd:69:13  */
  assign n326_o = n241_o;
  /* rtl/led_cmd.vhd:69:13  */
  assign n327_o = ~n326_o;
  assign n328_o = n247_o[0];
  /* rtl/led_cmd.vhd:69:13  */
  assign n329_o = n327_o ? n246_o : n328_o;
  assign n330_o = n247_o[1];
  /* rtl/led_cmd.vhd:69:13  */
  assign n331_o = n326_o ? n246_o : n330_o;
  assign n332_o = {n331_o, n329_o};
endmodule

module uart_rx_104_2_0
  (input  clk,
   input  rst,
   input  rx,
   output [7:0] data,
   output valid,
   output frame_err);
  reg [2:0] state;
  wire [2:0] sync;
  reg [6:0] count;
  reg [2:0] nbit;
  reg [7:0] shreg;
  wire n38_o;
  wire n45_o;
  wire n53_o;
  wire n54_o;
  wire [2:0] n56_o;
  wire n58_o;
  wire [31:0] n59_o;
  wire n61_o;
  wire n63_o;
  wire n64_o;
  wire n66_o;
  wire [2:0] n69_o;
  wire [31:0] n70_o;
  wire [31:0] n72_o;
  wire [6:0] n73_o;
  wire [2:0] n74_o;
  wire [6:0] n76_o;
  wire n78_o;
  wire [31:0] n79_o;
  wire n81_o;
  wire [6:0] n82_o;
  wire [7:0] n83_o;
  wire [31:0] n84_o;
  wire n86_o;
  wire [31:0] n87_o;
  wire [31:0] n89_o;
  wire [2:0] n90_o;
  wire [2:0] n92_o;
  wire [2:0] n93_o;
  wire [31:0] n94_o;
  wire [31:0] n96_o;
  wire [6:0] n97_o;
  wire n98_o;
  wire [6:0] n100_o;
  wire [2:0] n101_o;
  wire [7:0] n102_o;
  wire n104_o;
  wire [31:0] n105_o;
  wire n107_o;
  wire n109_o;
  wire n112_o;
  wire n115_o;
  wire [2:0] n118_o;
  wire [31:0] n119_o;
  wire [31:0] n121_o;
  wire [6:0] n122_o;
  wire n124_o;
  wire n126_o;
  wire [2:0] n127_o;
  wire [6:0] n128_o;
  wire n130_o;
  wire [2:0] n132_o;
  wire n134_o;
  wire [4:0] n135_o;
  reg n138_o;
  reg n142_o;
  reg [2:0] n145_o;
  reg [6:0] n148_o;
  reg [2:0] n151_o;
  reg [7:0] n153_o;
  wire n155_o;
  wire n157_o;
  wire [2:0] n159_o;
  reg [2:0] n168_q;
  reg n169_q;
  reg n170_q;
  wire [2:0] n171_o;
  reg [6:0] n172_q;
  reg [2:0] n173_q;
  reg [7:0] n174_q;
  reg n175_q;
  reg n176_q;
  assign data = shreg;
  assign valid = n175_q;
  assign frame_err = n176_q;
  /* rtl/uart_rx.vhd:29:10  */
  always @*
    state = n168_q; // (isignal)
  initial
    state = 3'b000;
  /* rtl/uart_rx.vhd:30:10  */
  assign sync = n171_o; // (signal)
  /* rtl/uart_rx.vhd:31:10  */
  always @*
    count = n172_q; // (isignal)
  initial
    count = 7'b0000000;
  /* rtl/uart_rx.vhd:32:10  */
  always @*
    nbit = n173_q; // (isignal)
  initial
    nbit = 3'b000;
  /* rtl/uart_rx.vhd:33:10  */
  always @*
    shreg = n174_q; // (isignal)
  initial
    shreg = 8'b00000000;
  /* rtl/uart_rx.vhd:41:24  */
  assign n38_o = sync[2];
  /* rtl/uart_rx.vhd:41:24  */
  assign n45_o = sync[1];
  /* rtl/uart_rx.vhd:50:24  */
  assign n53_o = sync[0];
  /* rtl/uart_rx.vhd:58:22  */
  assign n54_o = ~n53_o;
  /* rtl/uart_rx.vhd:58:11  */
  assign n56_o = n54_o ? 3'b001 : state;
  /* rtl/uart_rx.vhd:55:9  */
  assign n58_o = state == 3'b000;
  /* rtl/uart_rx.vhd:63:20  */
  assign n59_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:63:20  */
  assign n61_o = n59_o == 32'b00000000000000000000000000110011;
  /* rtl/uart_rx.vhd:63:43  */
  assign n63_o = n61_o | 1'b0;
  /* rtl/uart_rx.vhd:65:24  */
  assign n64_o = ~n53_o;
  /* rtl/uart_rx.vhd:65:30  */
  assign n66_o = n64_o | 1'b0;
  /* rtl/uart_rx.vhd:65:13  */
  assign n69_o = n66_o ? 3'b010 : 3'b000;
  /* rtl/uart_rx.vhd:71:28  */
  assign n70_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:71:28  */
  assign n72_o = n70_o + 32'b00000000000000000000000000000001;
  /* rtl/uart_rx.vhd:71:22  */
  assign n73_o = n72_o[6:0];  // trunc
  /* rtl/uart_rx.vhd:63:11  */
  assign n74_o = n63_o ? n69_o : state;
  /* rtl/uart_rx.vhd:63:11  */
  assign n76_o = n63_o ? 7'b0000000 : n73_o;
  /* rtl/uart_rx.vhd:62:9  */
  assign n78_o = state == 3'b001;
  /* rtl/uart_rx.vhd:75:20  */
  assign n79_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:75:20  */
  assign n81_o = n79_o == 32'b00000000000000000000000001100111;
  /* rtl/uart_rx.vhd:80:39  */
  assign n82_o = shreg[7:1];
  /* rtl/uart_rx.vhd:80:32  */
  assign n83_o = {n53_o, n82_o};
  /* rtl/uart_rx.vhd:82:21  */
  assign n84_o = {29'b0, nbit};  //  uext
  /* rtl/uart_rx.vhd:82:21  */
  assign n86_o = n84_o == 32'b00000000000000000000000000000111;
  /* rtl/uart_rx.vhd:85:28  */
  assign n87_o = {29'b0, nbit};  //  uext
  /* rtl/uart_rx.vhd:85:28  */
  assign n89_o = n87_o + 32'b00000000000000000000000000000001;
  /* rtl/uart_rx.vhd:85:23  */
  assign n90_o = n89_o[2:0];  // trunc
  /* rtl/uart_rx.vhd:75:11  */
  assign n92_o = n98_o ? 3'b011 : state;
  /* rtl/uart_rx.vhd:82:13  */
  assign n93_o = n86_o ? nbit : n90_o;
  /* rtl/uart_rx.vhd:88:28  */
  assign n94_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:88:28  */
  assign n96_o = n94_o + 32'b00000000000000000000000000000001;
  /* rtl/uart_rx.vhd:88:22  */
  assign n97_o = n96_o[6:0];  // trunc
  /* rtl/uart_rx.vhd:75:11  */
  assign n98_o = n86_o & n81_o;
  /* rtl/uart_rx.vhd:75:11  */
  assign n100_o = n81_o ? 7'b0000000 : n97_o;
  /* rtl/uart_rx.vhd:75:11  */
  assign n101_o = n81_o ? n93_o : nbit;
  /* rtl/uart_rx.vhd:75:11  */
  assign n102_o = n81_o ? n83_o : shreg;
  /* rtl/uart_rx.vhd:74:9  */
  assign n104_o = state == 3'b010;
  /* rtl/uart_rx.vhd:92:20  */
  assign n105_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:92:20  */
  assign n107_o = n105_o == 32'b00000000000000000000000001100111;
  /* rtl/uart_rx.vhd:93:30  */
  assign n109_o = n53_o | 1'b0;
  /* rtl/uart_rx.vhd:93:13  */
  assign n112_o = n109_o ? 1'b1 : 1'b0;
  /* rtl/uart_rx.vhd:93:13  */
  assign n115_o = n109_o ? 1'b0 : 1'b1;
  /* rtl/uart_rx.vhd:93:13  */
  assign n118_o = n109_o ? 3'b000 : 3'b100;
  /* rtl/uart_rx.vhd:101:28  */
  assign n119_o = {25'b0, count};  //  uext
  /* rtl/uart_rx.vhd:101:28  */
  assign n121_o = n119_o + 32'b00000000000000000000000000000001;
  /* rtl/uart_rx.vhd:101:22  */
  assign n122_o = n121_o[6:0];  // trunc
  /* rtl/uart_rx.vhd:92:11  */
  assign n124_o = n107_o ? n112_o : 1'b0;
  /* rtl/uart_rx.vhd:92:11  */
  assign n126_o = n107_o ? n115_o : 1'b0;
  /* rtl/uart_rx.vhd:92:11  */
  assign n127_o = n107_o ? n118_o : state;
  /* rtl/uart_rx.vhd:92:11  */
  assign n128_o = n107_o ? count : n122_o;
  /* rtl/uart_rx.vhd:91:9  */
  assign n130_o = state == 3'b011;
  /* rtl/uart_rx.vhd:105:11  */
  assign n132_o = n53_o ? 3'b000 : state;
  /* rtl/uart_rx.vhd:104:9  */
  assign n134_o = state == 3'b100;
  assign n135_o = {n134_o, n130_o, n104_o, n78_o, n58_o};
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n138_o = 1'b0;
      5'b01000: n138_o = n124_o;
      5'b00100: n138_o = 1'b0;
      5'b00010: n138_o = 1'b0;
      5'b00001: n138_o = 1'b0;
      default: n138_o = 1'bX;
    endcase
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n142_o = 1'b0;
      5'b01000: n142_o = n126_o;
      5'b00100: n142_o = 1'b0;
      5'b00010: n142_o = 1'b0;
      5'b00001: n142_o = 1'b0;
      default: n142_o = 1'bX;
    endcase
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n145_o = n132_o;
      5'b01000: n145_o = n127_o;
      5'b00100: n145_o = n92_o;
      5'b00010: n145_o = n74_o;
      5'b00001: n145_o = n56_o;
      default: n145_o = 3'bX;
    endcase
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n148_o = count;
      5'b01000: n148_o = n128_o;
      5'b00100: n148_o = n100_o;
      5'b00010: n148_o = n76_o;
      5'b00001: n148_o = 7'b0000000;
      default: n148_o = 7'bX;
    endcase
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n151_o = nbit;
      5'b01000: n151_o = nbit;
      5'b00100: n151_o = n101_o;
      5'b00010: n151_o = nbit;
      5'b00001: n151_o = 3'b000;
      default: n151_o = 3'bX;
    endcase
  /* rtl/uart_rx.vhd:54:7  */
  always @*
    case (n135_o)
      5'b10000: n153_o = shreg;
      5'b01000: n153_o = shreg;
      5'b00100: n153_o = n102_o;
      5'b00010: n153_o = shreg;
      5'b00001: n153_o = shreg;
      default: n153_o = 8'bX;
    endcase
  /* rtl/uart_rx.vhd:110:7  */
  assign n155_o = rst ? 1'b0 : n138_o;
  /* rtl/uart_rx.vhd:110:7  */
  assign n157_o = rst ? 1'b0 : n142_o;
  /* rtl/uart_rx.vhd:110:7  */
  assign n159_o = rst ? 3'b000 : n145_o;
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n168_q <= n159_o;
  initial
    n168_q = 3'b000;
  /* rtl/uart_rx.vhd:40:7  */
  always @(posedge clk)
    n169_q <= n45_o;
  /* rtl/uart_rx.vhd:40:7  */
  always @(posedge clk)
    n170_q <= n38_o;
  /* rtl/uart_rx.vhd:40:7  */
  assign n171_o = {rx, n170_q, n169_q};
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n172_q <= n148_o;
  initial
    n172_q = 7'b0000000;
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n173_q <= n151_o;
  initial
    n173_q = 3'b000;
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n174_q <= n153_o;
  initial
    n174_q = 8'b00000000;
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n175_q <= n155_o;
  /* rtl/uart_rx.vhd:49:5  */
  always @(posedge clk)
    n176_q <= n157_o;
endmodule

module top
  (input  clk,
   input  btn_n,
   input  rx,
   output tx,
   output ledg_n,
   output ledr_n);
  reg [1:0] rsync;
  wire rst;
  wire [7:0] rx_data;
  wire [7:0] tx_data;
  wire rx_valid;
  wire tx_valid;
  wire tx_ready;
  wire [1:0] leds;
  wire n6_o;
  wire n8_o;
  wire [1:0] n10_o;
  wire n15_o;
  wire [7:0] u_rx_data;
  wire u_rx_valid;
  wire u_rx_frame_err;
  wire [7:0] u_cmd_tx_data;
  wire u_cmd_tx_valid;
  wire [1:0] u_cmd_leds;
  wire u_tx_ready;
  wire u_tx_tx;
  wire n23_o;
  wire n24_o;
  wire n25_o;
  wire n26_o;
  reg [1:0] n27_q;
  assign tx = u_tx_tx;
  assign ledg_n = n26_o;
  assign ledr_n = n24_o;
  /* rtl/top.vhd:33:10  */
  always @*
    rsync = n27_q; // (isignal)
  initial
    rsync = 2'b11;
  /* rtl/top.vhd:34:10  */
  assign rst = n15_o; // (signal)
  /* rtl/top.vhd:35:10  */
  assign rx_data = u_rx_data; // (signal)
  /* rtl/top.vhd:35:19  */
  assign tx_data = u_cmd_tx_data; // (signal)
  /* rtl/top.vhd:36:10  */
  assign rx_valid = u_rx_valid; // (signal)
  /* rtl/top.vhd:37:10  */
  assign tx_valid = u_cmd_tx_valid; // (signal)
  /* rtl/top.vhd:37:20  */
  assign tx_ready = u_tx_ready; // (signal)
  /* rtl/top.vhd:38:10  */
  assign leds = u_cmd_leds; // (signal)
  /* rtl/top.vhd:44:14  */
  assign n6_o = ~btn_n;
  /* rtl/top.vhd:47:21  */
  assign n8_o = rsync[0];
  /* rtl/top.vhd:47:25  */
  assign n10_o = {n8_o, 1'b0};
  /* rtl/top.vhd:50:15  */
  assign n15_o = rsync[1];
  /* rtl/top.vhd:52:3  */
  uart_rx_104_2_0 u_rx (
    .clk(clk),
    .rst(rst),
    .rx(rx),
    .data(u_rx_data),
    .valid(u_rx_valid),
    .frame_err());
  /* rtl/top.vhd:58:3  */
  led_cmd u_cmd (
    .clk(clk),
    .rst(rst),
    .rx_data(rx_data),
    .rx_valid(rx_valid),
    .tx_ready(tx_ready),
    .tx_data(u_cmd_tx_data),
    .tx_valid(u_cmd_tx_valid),
    .leds(u_cmd_leds));
  /* rtl/top.vhd:65:3  */
  uart_tx #(
    .CLKS_PER_BIT(32'b00000000000000000000000001101000))
    u_tx (
    .clk(clk),
    .rst(rst),
    .data(tx_data),
    .valid(tx_valid),
    .ready(u_tx_ready),
    .tx(u_tx_tx));
  /* rtl/top.vhd:70:21  */
  assign n23_o = leds[0];
  /* rtl/top.vhd:70:13  */
  assign n24_o = ~n23_o;
  /* rtl/top.vhd:71:21  */
  assign n25_o = leds[1];
  /* rtl/top.vhd:71:13  */
  assign n26_o = ~n25_o;
  /* rtl/top.vhd:46:5  */
  always @(posedge clk or posedge n6_o)
    if (n6_o)
      n27_q <= 2'b11;
    else
      n27_q <= n10_o;
endmodule


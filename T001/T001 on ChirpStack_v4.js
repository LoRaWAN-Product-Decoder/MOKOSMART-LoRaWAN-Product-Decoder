var payloadTypeArray = [
    "Heartbeat"
    , "Location Fixed"
    , "Location Failure"
    , "Shutdown"
    , "Shock"
    , "Man Down detection"
    , "Event Message"
    , "Battery Consumption"
    , "GPS Limit"
    , "Tilt Detection"
    , "Tamper Alarm"];  // 新增
var operationModeArray = ["Standby mode", "Periodic mode", "Timing mode", "Motion mode", "Time-Segmented Mode"];
var rebootReasonArray = ["Restart after power failure", "Bluetooth command request", "LoRaWAN command request", "Power on after normal power off", "Factory reset"];
var positionTypeArray = [
    "WIFI positioning success (Customized Format)"
    , "WIFI positioning success (LoRa Cloud DAS Format, the positioning date would be upload to LoRa Cloud on Port199)"
    , "Bluetooth positioning success"
    , "GPS positioning success"
];
var posFailedReasonArray = [
    "WIFI positioning time is not enough (The location payload reporting interval is set too short, please increase the report interval of the current working mode via MKLoRa app)"
    , "WIFI positioning strategies timeout (Please increase the WIFI positioning timeout via MKLoRa app)"
    , "WIFI module is not detected, the WIFI module itself works abnormally"
    , "Bluetooth positioning time is not enough (The location payload reporting interval is set too short, please increase the report interval of the current working mode via MKLoRa app)"
    , "Bluetooth positioning strategies timeout (Please increase the Bluetooth positioning timeout via MKLoRa app)"
    , "Bluetooth broadcasting in progress (Please reduce the Bluetooth broadcast timeout or avoid Bluetooth positioning when Bluetooth broadcasting in process via MKLoRa app)"
    , "GPS positioning timeout (Pls increase GPS positioning timeout via MKLoRa app)"
    , "GPS positioning time is not enough (The location payload reporting interval is set too short, please increase the report interval of the current working mode via MKLoRa app)"
    , "GPS aiding positioning timeout (Please adjust GPS autonomous latitude and autonomous longitude)"
    , "The ephemeris of GPS aiding positioning is too old, need to be updated."
    , "PDOP limit (Please increase the PDOP value via MKLoRa app)"
    , "Interrupted by Downlink for Position"
    , "Interrupted positioning at start of movement(the movement ends too quickly, resulting in not enough time to complete the positioning)"
    , "Interrupted positioning at end of movement(the movement restarted too quickly, resulting in not enough time to complete the positioning)"
];
var shutdownTypeArray = [
    "Bluetooth command to turn off the device", 
    "LoRaWAN command to turn off the device", 
    "OFF by Button", 
    "Battery Run Out"];
var eventTypeArray = [
    "Start of movement"
    , "In movement"
    , "End of movement"
    , "Uplink Payload triggered by downlink message"
    , "Notify of ephemeris update start"
    , "Notify of ephemeris update end"
];

var iBeaconFlag = 0x007F;
var EddystoneUIDFlag = 0x003F;
var EddystoneURLFlag = 0x001F;
var EddystoneTLMFlag = 0x00FF;
var BXPiBeaconFlag = 0x01FF;
var BXPDeviceInfoFlag = 0x07FF;
var BXPACCFlag = 0x07FF;
var BXPTHFlag = 0x03FF;
var BXPButtonFlag = 0x0FFFF;
var BXPTagFlag = 0x0FFF;
var OtherTypeFlag = 0x1F;
var BXPPirFlag = 0x0FFF;
var BXPTofFlag = 0x03FF;
var nanoBeaconFlag = 0x01FF;

var beaconTypeArray = [
    "Other", "iBeacon", "Eddystone-UID", "Eddystone-URL", "Eddystone-TLM",
    "BXP-ACC", "BXP-T&H", "BXP-T&S", "BXP-DeviceInfo", "BXP-BUTTON",
    "BXP-PIR", "BXP-TOF", "BXP-iBeacon", "NanoBeaconInfo"
];

var sampleRateArray = ["1Hz", "10Hz", "25Hz", "50Hz", "100Hz", "200Hz", "400Hz", "1344Hz", "1620Hz", "5376Hz"];
var fullScaleArray = ["±2g", "±4g", "±8g", "±16g"];
var frameTypeArray = ["Single press mode", "Double press mode", "Long press mode", "Abnormal inactivity mode"];
var urlSchemeArray = ["http://www.", "https://www.", "http://", "https://"];
var urlExpansionArray = [".com/", ".org/", ".edu/", ".net/", ".info/", ".biz/", ".gov/", ".com", ".org", ".edu", ".net", ".info", ".biz", ".gov"];

// Decode uplink function.
//
// Input is an object with the following fields:
// - bytes = Byte array containing the uplink payload, e.g. [255, 230, 255, 0]
// - fPort = Uplink fPort.
// - variables = Object containing the configured device variables.
//
// Output must be an object with the following fields:
// - data = Object representing the decoded payload.
function decodeUplink(input) {
    var bytes = input.bytes;
    var fPort = input.fPort;
    var contain_vlotage = 0;
    var isMT001S = false;
    var deviceInfo = {};
    var data = {};
    if (fPort == 0 || fPort == 10 || fPort == 11) {
        deviceInfo.data = data;
        return deviceInfo;
    }

    data.port = fPort;
    data.hex_format_payload = bytesToHexString(bytes, 0, bytes.length);

    var index = 0;

    //通用帧头第一字节
    var operationModeCode = bytes[index] & 0x07;
    data.operation_mode = operationModeArray[operationModeCode];

    var batteryLevelCode = bytes[index] & 0x08;
    data.battery_level = batteryLevelCode == 0 ? "Normal" : "Low battery";

    var manDownStatusCode = bytes[index] & 0x10;
    data.mandown_status = manDownStatusCode == 0 ? "Not in idle" : "In idle";

    var motionStateSinceLastPaylaodCode = bytes[index] & 0x20;
    data.motion_state_since_last_paylaod = motionStateSinceLastPaylaodCode == 0 ? "No" : "Yes";

    var positioningTypeCode = bytes[index] & 0x40;
    data.positioning_type = positioningTypeCode == 0 ? "Normal" : "Downlink for position";

    var tamperAlarmCode = bytes[index] & 0x80;
    data.tamper_alarm_status_type = tamperAlarmCode == 1 ? "Tamper Alarm Triggered" : "NO Tamper Alarm";

    index ++;


    var date = new Date();
    var timestamp = Math.trunc(date.getTime() / 1000);
    var offsetHours = Math.abs(Math.floor(date.getTimezoneOffset() / 60));
    data.timestamp = timestamp;
    data.time = parse_time(timestamp, offsetHours);
    data.timezone = timezone_decode(offsetHours * 2);

    if (fPort == 12 && bytes.length == 11) {
        parse_port12_data(data, bytes, fPort);
        deviceInfo.data = data
        return deviceInfo;
    }

    //通用帧头第二字节(MCU温度)
    var temperature = signedHexToInt(bytesToHexString(bytes, index, 1)) + '°C';
    data.temperature = temperature;
    index += 1;

    //通用帧头第三字节
    data.ack = bytes[index] & 0x0f;
    var tempVoltage = ((bytes[index] & 0xf0) >> 4);
    data.battery_value = (2.8 + tempVoltage * 0.1).toFixed(1).toString();
    index ++;

    //仅MT001S才有第四字节
    if (isMT001S) {
        data.battery_percent = bytes[index] & 0x7f + '%';
        data.charging_stats = ((bytes[index] & 0x80) == 0x80) ? 'charging' : 'No charging'
        index ++;
    }

    if (fPort == 1 && (bytes.length == 5 || bytes.length == 6)) {
        data.payload_type = payloadTypeArray[0];
        parse_port1_data(data, bytes.slice(index));
    } else if (fPort == 2 && bytes.length >= 7) {
        data.payload_type = payloadTypeArray[1];
        parse_port2_data(data, bytes.slice(index),contain_vlotage);
    } else if (fPort == 3 && (bytes.length == 8 || bytes.length == 9)) {
        data.payload_type = payloadTypeArray[7];
        parse_port3_data(data, bytes.slice(index));
    } else if (fPort == 4 && bytes.length >= 5) {
        data.payload_type = payloadTypeArray[2];
        parse_port4_data(data, bytes.slice(index));
    } else if (fPort == 5 && (bytes.length == 4 || bytes.length == 5)) {
        data.payload_type = payloadTypeArray[3];
        var obj = {};
        var shutdownTypeCode = bytesToInt(bytes, index, 1);
        obj.shutdown_type = shutdownTypeArray[shutdownTypeCode];
        data.obj = obj;
    } else if (fPort == 6 && (bytes.length == 4 || bytes.length == 5)) {
        data.payload_type = payloadTypeArray[4];
        data.number_of_shocks = bytesToInt(bytes, index, 1);
    } else if (fPort == 7 && (bytes.length == 5 || bytes.length == 6)) {
        data.payload_type = payloadTypeArray[5];
        var obj = {};
        obj.total_idle_time = bytesToInt(bytes, index, 2);
        data.obj = obj;
    } else if (fPort == 8 && (bytes.length == 4 || bytes.length == 5)) {
        data.payload_type = payloadTypeArray[6];
        var eventTypeCode = bytesToInt(bytes, index, 1);
        data.event_type = eventTypeArray[eventTypeCode];
    } else if (fPort == 9 && (bytes.length == 63 || bytes.length == 64)) {
        data.payload_type = payloadTypeArray[7];
        parse_port9_data(data, bytes.slice(index), fPort);
    } else if (fPort == 13 && (bytes.length == 7 || bytes.length == 8)) {
        data.payload_type = payloadTypeArray[10];
        data.tamper_alarm_timestamp = bytesToInt(bytes, index, 4);
        data.time = parse_time(data.tamper_alarm_timestamp, 0);
    }
    // data.obj = data_dic;
    // console.log(data);
    deviceInfo.data = data;
    return deviceInfo;
}

/*********************Port Parse*************************/
function parse_port1_data(data, bytes) {
    var obj = {};
    var index = 0;

    obj.reboot_reason = rebootReasonArray[bytes[index]];
    index ++;

    var majorVersion = (bytes[index] >> 6) & 0x03;
    var minorVersion = (bytes[index] >> 4) & 0x03;
    var patchVersion = bytes[index] & 0x0f;
    var firmwareVersion = 'V' + majorVersion + '.' + minorVersion + '.' + patchVersion;
    obj.firmware_version = firmwareVersion;

    data.obj = obj;
}

function parse_port2_data(data, bytes, contain_vlotage) {
    var positionTypeCode = bytesToInt(bytes, 2, 1);
    data.position_type_code = positionTypeCode;
    data.position_success_type = positionTypeArray[positionTypeCode];
    var sub_bytes = bytes.slice(4, 4 + bytes[3]);
    if (positionTypeCode == 2) {
        var positionData = parse_position_data(sub_bytes, contain_vlotage);
        data.mac_data = positionData;
    } else if (positionTypeCode == 3) {
        var latitude = Number(signedHexToInt(bytesToHexString(sub_bytes, 0, 4)) * 0.0000001).toFixed(7);
        var longitude = Number(signedHexToInt(bytesToHexString(sub_bytes, 4, 4)) * 0.0000001).toFixed(7);
        var pdop = Number(bytesToInt(sub_bytes, 8, 1) * 0.1).toFixed(1);
        data.latitude = latitude;
        data.longitude = longitude;
        data.pdop = pdop;
    }
    const dateArr = bytes.slice(-4);
    const date = new Date(1000 * bytesToInt(dateArr, 0, dateArr.length));

    var timestamp = Math.trunc(date.getTime() / 1000);
    data.timestamp = timestamp;

    var offsetHours = Math.abs(Math.floor(date.getTimezoneOffset() / 60));

    data.time = parse_time(timestamp, offsetHours);
}

function parse_port3_data(data, bytes) {
    var index = 0;
    // 低电百分比：0xff 表示不可充电电池，无百分比
    var percent = bytesToInt(bytes, index, 1);
    if (percent != 0xff) {
        data.low_power_percent = percent + '%';
    }
    index ++;
    data.current_cicle_battery_total_consumer = bytesToInt(bytes, index, 4) * 0.001 + "mAH";
}

function parse_port4_data(data, bytes) {
    var obj = {};
    var failedTypeCode = bytesToInt(bytes, 0, 1);
    var dataLen = bytesToInt(bytes, 1, 1);
    var dataBytes = bytes.slice(2);
    if (failedTypeCode == 6 || failedTypeCode == 7 || failedTypeCode == 10
        || failedTypeCode == 11 || failedTypeCode == 12 || failedTypeCode == 13) {
        var data_list = [];
        const pdop = bytesToInt(dataBytes, 0, 1);
        if (pdop == 255) {
            obj.pdop = 'Unknown';
        } else {
            obj.pdop = pdop / 10;
        }
        
        var temp_sub = dataBytes.slice(1);
        for (var i = 0; i < dataLen - 1; i++) {
            var stringValue = bytesToInt(temp_sub, (i * 1), 1);
            data_list.push(stringValue);
        }
        obj.reasons_for_positioning_failure_code = failedTypeCode;
        obj.reasons_for_positioning_failure = posFailedReasonArray[failedTypeCode];
        obj.location_failure_data = data_list;
        data.obj = obj;
    } else if (failedTypeCode == 3 || failedTypeCode == 4) {
        //蓝牙定位失败
        obj.reasons_for_positioning_failure_code = failedTypeCode;
        obj.reasons_for_positioning_failure = posFailedReasonArray[failedTypeCode];
        data.obj = obj;
    }
}

function parse_port9_data(data, bytes, port) {
    var obj = {};
    var index = 0;
    obj.work_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.adv_times = bytesToInt(bytes, index, 4);
    index += 4;

    obj.axis_sleep_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.axis_wakeup_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.light_sensor_power_consumption = bytesToInt(bytes, index, 4);
    index += 4;

    obj.ble_position_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.gps_position_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.indicator_work_total_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.network_indicator_work_total_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.position_indicator_work_total_time = bytesToInt(bytes, index, 4);
    index += 4;

    obj.stationary_positioning_times_in_motion_mode = bytesToInt(bytes, index, 4);
    index += 4;

    obj.movement_positioning_times_in_motion_mode = bytesToInt(bytes, index, 4);
    index += 4;

    obj.lora_send_times = bytesToInt(bytes, index, 4);
    index += 4;

    obj.lora_power = bytesToInt(bytes, index, 4);
    index += 4;

    obj.total_power = bytesToInt(bytes, index, 4);
    index += 4;

    data.obj = obj;
}

function parse_port12_data(data, bytes, port) {
    var obj = {};
    obj.ack = bytes[1] & 0x0f;
    obj.battery_value = (((bytes[1] >> 4) & 0xf) * 0.1 + 2.2).toFixed(1).toString() + "V";
    obj.latitude = Number(signedHexToInt(bytesToHexString(bytes, 2, 4)) * 0.0000001).toFixed(7)
        + '°';
    obj.longitude = Number(signedHexToInt(bytesToHexString(bytes, 6, 4)) * 0.0000001).toFixed(7)
        + '°';
    obj.pdop = (bytesToInt(bytes, 10, 1) * 0.1).toFixed(1).toString();
    data.obj = obj;
}

// PORT2 蓝牙定位数据：不定数量蓝牙数据，逐条解析直到数据结束（T001 没有条数字段）
// 每条 = mac(6) + RSSI(有符号1) + [电池电压(2)，contain_vlotage 为真时] + beacon 数据
// beacon 数据 = beacon type(1) + 可选内容（严格按 LW003-B PRO fPort==5 的解析方式）
function parse_position_data(bytes, contain_vlotage) {
    var mac_data = [];
    var index = 0;

    while (index + 7 <= bytes.length) {
        var item = {};

        item.mac_address = bytesToHexString(bytes, index, 6);
        index += 6;

        item.rssi = bytes[index++] - 256 + 'dBm';

        if (contain_vlotage) {
            if (index + 2 > bytes.length) {
                mac_data.push(item);
                break;
            }
            var voltage = bytesToInt(bytes, index, 2);
            item.voltage = (voltage == 65535) ? "No Voltage" : (voltage + "mV");
            index += 2;
        }

        if (index >= bytes.length) {
            mac_data.push(item);
            break;
        }

        var beacon_type = bytes[index++];
        var typeCode = beacon_type & 0x7f;
        // Bit7：需要上报的回应包内容丢失标志，0 正常，1 回应包丢失
        var no_response_package = (beacon_type >> 7) & 0x01;
        item.type_code = typeCode;
        item.beacon_type = beaconTypeArray[typeCode];
        item.no_response_package = no_response_package;

        if (typeCode == 0) {
            // Other 设备：beacon 数据为若干数据块，无数据块数量字段，解析到数据结束
            var dataBlocks = [];
            while (index < bytes.length) {
                var dataBlockLength = bytes[index++];
                var errorCode = (dataBlockLength >> 6) & 0x03;
                var blockLength = dataBlockLength & 0x3F;
                if (blockLength < 1) {
                    break;
                }
                var dataBlock = {};
                dataBlock.error_code = errorCode;
                dataBlock.length = blockLength;
                dataBlock.type = bytesToHexString(bytes, index, 1);
                index += 1;
                if (errorCode == 0 && blockLength > 1) {
                    var blockDataLength = Math.min(blockLength - 1, bytes.length - index);
                    dataBlock.item = bytesToHexString(bytes, index, blockDataLength);
                    index += blockDataLength;
                }
                dataBlocks.push(dataBlock);
            }
            item.dataBlocks = dataBlocks;
            mac_data.push(item);
            continue;
        } else if (typeCode == 1) {
            // iBeaconFlag
            var flag = iBeaconFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                var uuid1 = bytesToHexString(bytes, index, 4);
                index += 4;
                var uuid2 = bytesToHexString(bytes, index, 2);
                index += 2;
                var uuid3 = bytesToHexString(bytes, index, 2);
                index += 2;
                var uuid4 = bytesToHexString(bytes, index, 2);
                index += 2;
                var uuid5 = bytesToHexString(bytes, index, 6);
                index += 6;
                var uuid = uuid1 + "-" + uuid2 + "-" + uuid3 + "-" + uuid4 + "-" + uuid5;
                item.uuid = uuid.toUpperCase();
            }
            if (flag & 0x10) {
                item.major = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x20) {
                item.minor = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x40) {
                var rangingData = bytes[index++];
                item.rssi_1m = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
            }
            if (flag & 0x0180) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 2) {
            // EddystoneUIDFlag
            var flag = EddystoneUIDFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.rssi_0m = signedHexToInt(bytesToHexString(bytes, index, 1)) + 'dBm';
                index++;
            }
            if (flag & 0x10) {
                item.namespace = bytesToHexString(bytes, index, 10).toUpperCase();
                index += 10;
            }
            if (flag & 0x20) {
                item.instance_id = bytesToHexString(bytes, index, 6).toUpperCase();
                index += 6;
            }
            if (flag & 0xC0) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 3) {
            // EddystoneURLFlag
            var flag = EddystoneURLFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.rssi_0m = signedHexToInt(bytesToHexString(bytes, index, 1)) + 'dBm';
                index++;
            }
            if (flag & 0x10) {
                var length = bytes[index++];
                var urlSchemeDesc = urlSchemeArray[bytes[index++]];
                var urlExpansionValue = bytes[index + length - 2];
                if (urlExpansionValue > 13) {
                    item.url = urlSchemeDesc + bytesToString(bytes, index, length - 1);
                } else {
                    var urlExpansionDesc = urlExpansionArray[urlExpansionValue];
                    item.url = urlSchemeDesc + bytesToString(bytes, index, length - 2) + urlExpansionDesc;
                }
                index += length - 1;
            }
            if (flag & 0x60) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 4) {
            // EddystoneTLMFlag
            var flag = EddystoneTLMFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.tlm_version = bytes[index++] == 0 ? "Unencrypted TLM" : "Encrypted TLM";
            }
            if (flag & 0x10) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                index += 2;
            }
            if (flag & 0x20) {
                var tempInt = bytes[index++];
                var tempDecimal = bytes[index++];
                tempInt = tempInt > 128 ? tempInt - 256 : tempInt;
                tempDecimal = tempDecimal / 256;
                item.temperature = (tempInt + tempDecimal).toFixed(1) + '℃';
            }
            if (flag & 0x40) {
                item.adv_cnt = bytesToInt(bytes, index, 4);
                index += 4;
            }
            if (flag & 0x80) {
                item.sec_cnt = bytesToInt(bytes, index, 4);
                index += 4;
            }
            if (flag & 0x0300) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 5) {
            // BXPACCFlag
            var flag = BXPACCFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                var tx_power = bytes[index] < 128 ? bytes[index++] : bytes[index++] - 256;
                item.tx_power = tx_power + "dBm";
            }
            if (flag & 0x10) {
                var rangingData = bytes[index++];
                item.ranging_data = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
            }
            if (flag & 0x20) {
                item.adv_interval = bytes[index++] * 100 + "ms";
            }
            if (flag & 0x40) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                index += 2;
            }
            if (flag & 0x80) {
                item.sample_rate = sampleRateArray[bytes[index++]];
            }
            if (flag & 0x0100) {
                item.full_scale_index = bytes[index];
                item.full_scale = fullScaleArray[bytes[index]];
                index++;
            }
            if (flag & 0x0200) {
                item.motion_threshold = bytes[index++] / 10 + "g";
            }
            if (flag & 0x0400) {
                var x_axis = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
                var y_axis = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
                var z_axis = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
                item.x_axis_data = x_axis;
                item.y_axis_data = y_axis;
                item.z_axis_data = z_axis;
                item.axis_data = "X:" + x_axis + " Y:" + y_axis + " Z:" + z_axis;
            }
            if (flag & 0x1800) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 6) {
            // BXPTHFlag
            var flag = BXPTHFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                var tx_power = bytes[index] < 128 ? bytes[index++] : bytes[index++] - 256;
                item.tx_power = tx_power + "dBm";
            }
            if (flag & 0x10) {
                var rangingData = bytes[index++];
                item.ranging_data = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
            }
            if (flag & 0x20) {
                item.adv_interval = bytes[index++] * 100 + "ms";
            }
            if (flag & 0x40) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                index += 2;
            }
            if (flag & 0x80) {
                var temperature = bytesToInt(bytes, index, 2);
                if (temperature > 0x8000) {
                    item.temperature = "-" + (0x10000 - temperature) / 10 + '℃';
                } else {
                    item.temperature = temperature / 10 + '℃';
                }
                index += 2;
            }
            if (flag & 0x0100) {
                item.humidity = bytesToInt(bytes, index, 2) / 10 + '%';
                index += 2;
            }
            if (flag & 0x0600) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 7) {
            // BXPTagFlag
            var flag = BXPTagFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.hall_sensor_status = bytes[index] & 0x01 ? "Magnet away/absent" : "Magnet approach/present";
                item.accelerometer_sensor_status = bytes[index] & 0x02 ? "In move" : "In static";
                item.accelerometer_sensor_equipped_status = bytes[index] & 0x04 ? "Equipped" : "Not equipped";
                index++;
            }
            if (flag & 0x10) {
                item.hall_trigger_count = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x20) {
                item.motion_trigger_count = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x40) {
                item.x_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
                item.y_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
                item.z_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                index += 2;
            }
            if (flag & 0x80) {
                item.temperature = Number(signedHexToInt(bytesToHexString(bytes, index, 2)) * 0.1).toFixed(1) + '℃';
                index += 2;
            }
            if (flag & 0x0100) {
                item.humidity = Number(signedHexToInt(bytesToHexString(bytes, index, 2)) * 0.1).toFixed(1) + '%';
                index += 2;
            }
            if (flag & 0x0200) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                index += 2;
            }
            if (flag & 0x0400) {
                var length = bytes[index++];
                item.tag_id = bytesToHexString(bytes, index, length);
                index += length;
            }
            if (!no_response_package) {
                if (flag & 0x0800) {
                    var length = bytes[index++];
                    item.adv_name = bytesToString(bytes, index, length);
                    index += length;
                }
            }
            if (flag & 0x3000) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 8) {
            // BXPDeviceInfoFlag
            var flag = BXPDeviceInfoFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                var tx_power = bytes[index] < 128 ? bytes[index++] : bytes[index++] - 256;
                item.tx_power = tx_power + "dBm";
            }
            if (flag & 0x10) {
                var rangingData = bytes[index++];
                item.ranging_data = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
            }
            if (flag & 0x20) {
                item.adv_interval = bytes[index++] * 100 + "ms";
            }
            if (flag & 0x40) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                index += 2;
            }
            if (flag & 0x80) {
                item.password_verification_status = (bytes[index] & 0x02) ? "Disabled" : "Enabled";
                item.ambient_light_sensor_status = (bytes[index] & 0x04) ? "Equipped" : "Not equipped";
                index++;
            }
            if (flag & 0x0100) {
                item.connectable_switch_status = (bytes[index] & 0x01) ? "Connectable" : "Unconnectable";
                item.ambient_light_switch_status = (bytes[index] & 0x02) ? "Ambient light detected" : "Ambient light not detected";
                index++;
            }
            if (flag & 0x0200) {
                var firmware_ver_major = bytes[index] >> 4;
                var firmware_ver_minor = bytes[index++] & 0x0F;
                var firmware_ver_patch = bytes[index++];
                item.firmware_version = "V" + firmware_ver_major + "." + firmware_ver_minor + "." + firmware_ver_patch;
            }
            if (!no_response_package) {
                if (flag & 0x0400) {
                    var length = bytes[index++];
                    item.adv_name = bytesToString(bytes, index, length);
                    index += length;
                }
            }
            if (flag & 0x1800) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 9) {
            // BXPButtonFlag
            var flag = BXPButtonFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.frame_type_code = bytes[index++] & 0x03;
                item.frame_type = frameTypeArray[item.frame_type_code];
            }
            if (flag & 0x10) {
                item.password_verification_status = (bytes[index] & 0x01) ? "Password verification enabled" : "Password verification disabled";
                item.alarm_triggered_status = (bytes[index] & 0x02) ? "Alarm be triggered" : "Alarm not be triggered";
                index++;
            }
            if (flag & 0x20) {
                item.trigger_count = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x40) {
                var length = bytes[index++];
                item.device_id = bytesToHexString(bytes, index, length);
                index += length;
            }
            if (flag & 0x80) {
                item.firmware_type = bytes[index++];
            }
            if (flag & 0x0100) {
                var length = bytes[index++];
                item.adv_name = bytesToString(bytes, index, length);
                index += length;
            }
            if (!no_response_package) {
                if (flag & 0x0200) {
                    item.full_scale = fullScaleArray[bytes[index++]];
                }
                if (flag & 0x0400) {
                    item.motion_threshold = bytesToInt(bytes, index, 2);
                    index += 2;
                }
                if (flag & 0x0800) {
                    item.x_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                    index += 2;
                    item.y_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                    index += 2;
                    item.z_axis_data = signedHexToInt(bytesToHexString(bytes, index, 2));
                    index += 2;
                }
                if (flag & 0x1000) {
                    item.temperature = Number(signedHexToInt(bytesToHexString(bytes, index, 2)) * 0.1).toFixed(1) + '℃';
                    index += 2;
                }
                if (flag & 0x2000) {
                    var rangingData = bytes[index++];
                    item.ranging_data = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
                }
                if (flag & 0x4000) {
                    item.battery_voltage = bytesToInt(bytes, index, 2) + "mV";
                    index += 2;
                }
                if (flag & 0x8000) {
                    var tx_power = bytes[index] < 128 ? bytes[index++] : bytes[index++] - 256;
                    item.tx_power = tx_power + "dBm";
                }
            }
            if (flag & 0x030000) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 10) {
            // BXPPirFlag
            var flag = BXPPirFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.delay_response_status = '0x' + bytesToHexString(bytes, index, 1);
                index++;
            }
            if (flag & 0x10) {
                item.door_status = '0x' + bytesToHexString(bytes, index, 1);
                index++;
            }
            if (flag & 0x20) {
                item.sensor_sensitivity = '0x' + bytesToHexString(bytes, index, 1);
                index++;
            }
            if (flag & 0x40) {
                item.sensor_detection_status = '0x' + bytesToHexString(bytes, index, 1);
                index++;
            }
            if (flag & 0x80) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + 'mV';
                index += 2;
            }
            if (flag & 0x0100) {
                item.major = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x0200) {
                item.minor = bytesToInt(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x0400) {
                item.rssi_1m = bytes[index++] - 256 + 'dBm';
            }
            if (!no_response_package) {
                if (flag & 0x0800) {
                    var length = bytes[index++];
                    item.adv_name = bytesToString(bytes, index, length);
                    index += length;
                }
            }
            if (flag & 0x3000) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 11) {
            // BXPTofFlag
            var flag = BXPTofFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (flag & 0x08) {
                item.mfg_code = '0x' + bytesToHexString(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x10) {
                item.beacon_code = '0x' + bytesToHexString(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x20) {
                item.battery_voltage = bytesToInt(bytes, index, 2) + 'mV';
                index += 2;
            }
            if (flag & 0x40) {
                item.ranging_data = bytesToInt(bytes, index, 2) + 'mm';
                index += 2;
            }
            if (flag & 0x80) {
                item.user_data = '0x' + bytesToHexString(bytes, index, 2);
                index += 2;
            }
            if (flag & 0x0100) {
                item.sub_type = '0x' + bytesToHexString(bytes, index, 1);
                index++;
            }
            if (!no_response_package) {
                if (flag & 0x0200) {
                    var length = bytes[index++];
                    item.adv_name = bytesToString(bytes, index, length);
                    index += length;
                }
            }
            if (flag & 0x0c00) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 12) {
            // BXPiBeaconFlag
            var flag = BXPiBeaconFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (!no_response_package) {
                if (flag & 0x08) {
                    var uuid1 = bytesToHexString(bytes, index, 4);
                    index += 4;
                    var uuid2 = bytesToHexString(bytes, index, 2);
                    index += 2;
                    var uuid3 = bytesToHexString(bytes, index, 2);
                    index += 2;
                    var uuid4 = bytesToHexString(bytes, index, 2);
                    index += 2;
                    var uuid5 = bytesToHexString(bytes, index, 6);
                    index += 6;
                    var uuid = uuid1 + "-" + uuid2 + "-" + uuid3 + "-" + uuid4 + "-" + uuid5;
                    item.uuid = uuid.toUpperCase();
                }
                if (flag & 0x10) {
                    item.major = bytesToInt(bytes, index, 2);
                    index += 2;
                }
                if (flag & 0x20) {
                    item.minor = bytesToInt(bytes, index, 2);
                    index += 2;
                }
                if (flag & 0x40) {
                    var rangingData = bytes[index++];
                    item.rssi_1m = rangingData == 0 ? "0dBm" : rangingData - 256 + "dBm";
                }
                if (flag & 0x80) {
                    var tx_power = bytes[index] < 128 ? bytes[index++] : bytes[index++] - 256;
                    item.tx_power = tx_power + "dBm";
                }
                if (flag & 0x0100) {
                    item.adv_interval = bytes[index++] * 100 + "ms";
                }
            }
            if (flag & 0x0600) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        } else if (typeCode == 13) {
            // nanoBeaconFlag
            var flag = nanoBeaconFlag;
            if (flag & 0x04) {
                item.timestamp = parse_time(bytesToInt(bytes, index, 4), 0);
                index += 4;
            }
            if (!no_response_package) {
                if (flag & 0x08) {
                    item.mfg_code = '0x' + bytesToHexString(bytes, index, 2);
                    index += 2;
                }
                if (flag & 0x10) {
                    item.adv_type_status = bytesToInt(bytes, index, 1) === 0 ? 'Normal' : 'Trigger';
                    index += 1;
                }
                if (flag & 0x20) {
                    item.battery_voltage = Math.round(bytesToInt(bytes, index, 1) * 31.25) + 'mV';
                    index += 1;
                }
                if (flag & 0x40) {
                    item.temperature = (signedHexToInt(bytesToHexString(bytes, index, 2)) * 0.01) + '°C';
                    index += 2;
                }
                if (flag & 0x80) {
                    item.sec_cnt = bytesToInt(bytes, index, 4);
                    index += 4;
                }
                if (flag & 0x0100) {
                    var status = bytesToHexString(bytes, index, 1);
                    var status_string = '';
                    if (status == 'dd') {
                        status_string = 'No Alarm';
                    } else if (status == 'fd') {
                        status_string = 'Cut-off Alarm';
                    } else if (status == 'cd') {
                        status_string = 'Button Alarm';
                    } else if (status == 'ed') {
                        status_string = 'Button alarm and Cut-off alarm';
                    }
                    item.trigger_status = status_string;
                    index += 1;
                }
            }
            if (flag & 0x0200) {
                item.raw_data = bytesToHexString(bytes, index, bytes.length - index).toUpperCase();
                index = bytes.length;
            }
        }

        mac_data.push(item);
    }
    return mac_data;
}

/*********************Port Parse*************************/

function bytesToHexString(bytes, start, len) {
    var char = [];
    for (var i = 0; i < len; i++) {
        var data = bytes[start + i].toString(16);
        var dataHexStr = ("0x" + data) < 0x10 ? ("0" + data) : data;
        char.push(dataHexStr);
    }
    return char.join("");
}

function bytesToString(bytes, start, len) {
    var char = [];
    for (var i = 0; i < len; i++) {
        char.push(String.fromCharCode(bytes[start + i]));
    }
    return char.join("");
}

function bytesToInt(bytes, start, len) {
    var value = 0;
    for (var i = 0; i < len; i++) {
        var m = ((len - 1) - i) * 8;
        value = value | bytes[start + i] << m;
    }
    // var value = ((bytes[start] << 24) | (bytes[start + 1] << 16) | (bytes[start + 2] << 8) | (bytes[start + 3]));
    return value;
}

function timezone_decode(tz) {
    var tz_str = "UTC";
    tz = tz > 128 ? tz - 256 : tz;
    if (tz < 0) {
        tz_str += "-";
        tz = -tz;
    } else {
        tz_str += "+";
    }

    if (tz < 20) {
        tz_str += "0";
    }

    tz_str += String(parseInt(tz / 2));
    tz_str += ":"

    if (tz % 2) {
        tz_str += "30"
    } else {
        tz_str += "00"
    }

    return tz_str;
}

function parse_time(timestamp, timezone) {
    timezone = timezone > 64 ? timezone - 128 : timezone;
    timestamp = timestamp + timezone * 3600;
    if (timestamp < 0) {
        timestamp = 0;
    }

    var d = new Date(timestamp * 1000);
    //d.setUTCSeconds(1660202724);

    var time_str = "";
    time_str += d.getUTCFullYear();
    time_str += "-";
    time_str += formatNumber(d.getUTCMonth() + 1);
    time_str += "-";
    time_str += formatNumber(d.getUTCDate());
    time_str += " ";

    time_str += formatNumber(d.getUTCHours());
    time_str += ":";
    time_str += formatNumber(d.getUTCMinutes());
    time_str += ":";
    time_str += formatNumber(d.getUTCSeconds());

    return time_str;
}

function formatNumber(number) {
    return number < 10 ? "0" + number : number;
}

function signedHexToInt(hexStr) {
    var twoStr = parseInt(hexStr, 16).toString(2); // 将十六转十进制，再转2进制
    var bitNum = hexStr.length * 4; // 1个字节 = 8bit ，0xff 一个 "f"就是4位
    if (twoStr.length < bitNum) {
        while (twoStr.length < bitNum) {
            twoStr = "0" + twoStr;
        }
    }
    if (twoStr.substring(0, 1) == "0") {
        // 正数
        twoStr = parseInt(twoStr, 2); // 二进制转十进制
        return twoStr;
    }
    // 负数
    var twoStr_unsign = "";
    twoStr = parseInt(twoStr, 2) - 1; // 补码：(负数)反码+1，符号位不变；相对十进制来说也是 +1，但这里是负数，+1就是绝对值数据-1
    twoStr = twoStr.toString(2);
    twoStr_unsign = twoStr.substring(1, bitNum); // 舍弃首位(符号位)
    // 去除首字符，将0转为1，将1转为0   反码
    twoStr_unsign = twoStr_unsign.replace(/0/g, "z");
    twoStr_unsign = twoStr_unsign.replace(/1/g, "0");
    twoStr_unsign = twoStr_unsign.replace(/z/g, "1");
    twoStr = -parseInt(twoStr_unsign, 2);
    return twoStr;
}

String.prototype.format = function () {
    if (arguments.length == 0)
        return this;
    for (var s = this, i = 0; i < arguments.length; i++)
        s = s.replace(new RegExp("\\{" + i + "\\}", "g"), arguments[i]);
    return s;
};

// convert a byte value to signed int8
function int8(byte) {
    var sign = byte & (1 << 7);
    if (sign) {
        return 0xFFFFFF00 | byte;
    }
    return byte;
}

function getData(hex) {
	var length = hex.length;
	var datas = [];
	for (var i = 0; i < length; i += 2) {
		var start = i;
		var end = i + 2;
		var data = parseInt("0x" + hex.substring(start, end));
		datas.push(data);
	}
	return datas;
}

// var input = {};
// input.fPort = 10;
// input.bytes = getData("031F00015200BC00CD0A02");
// console.log(JSON.stringify(decodeUplink(input), null, 2));
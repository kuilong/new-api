package sora

import (
	"testing"

	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/assert"
)

func TestParseTaskResult_NewAPIFormat(t *testing.T) {
	respBody := []byte(`{
		"data": {
			"created_at": 1783865585,
			"id": "task_BdOtxgLiZ6kS1SMkJXcRXlvs0jryzxmI",
			"model": "grok-imagine-video-1.5-preview",
			"object": "video",
			"progress": 0,
			"prompt": "@图1作为参考图：参考画面1",
			"public_task_id": "task_BdOtxgLiZ6kS1SMkJXcRXlvs0jryzxmI",
			"quality": "standard",
			"seconds": "4",
			"size": "720x1280",
			"status": "queued",
			"task_id": "task_BdOtxgLiZ6kS1SMkJXcRXlvs0jryzxmI"
		},
		"fail_reason": "任务失败",
		"finish_time": 1783865587,
		"id": "task_BdOtxgLiZ6kS1SMkJXcRXlvs0jryzxmI",
		"progress": "0%",
		"result_url": "",
		"start_time": 1783865585,
		"status": "QUEUED",
		"submit_time": 1783865585,
		"task_id": "task_BdOtxgLiZ6kS1SMkJXcRXlvs0jryzxmI"
	}`)

	adaptor := &TaskAdaptor{}
	result, err := adaptor.ParseTaskResult(respBody)

	assert.NoError(t, err)
	assert.Equal(t, model.TaskStatusQueued, result.Status)
}

func TestParseTaskResult_NewAPIFormat_Failure(t *testing.T) {
	respBody := []byte(`{
		"data": {
			"status": "failed",
			"progress": 0
		},
		"fail_reason": "任务失败",
		"status": "FAILURE",
		"progress": "100%"
	}`)

	adaptor := &TaskAdaptor{}
	result, err := adaptor.ParseTaskResult(respBody)

	assert.NoError(t, err)
	assert.Equal(t, model.TaskStatusFailure, result.Status)
	assert.Equal(t, "任务失败", result.Reason)
}

func TestParseTaskResult_NewAPIFormat_Success(t *testing.T) {
	respBody := []byte(`{
		"data": {
			"status": "completed",
			"progress": 100
		},
		"status": "SUCCESS",
		"progress": "100%"
	}`)

	adaptor := &TaskAdaptor{}
	result, err := adaptor.ParseTaskResult(respBody)

	assert.NoError(t, err)
	assert.Equal(t, model.TaskStatusSuccess, result.Status)
}

func TestParseTaskResult_OpenAIFormat(t *testing.T) {
	respBody := []byte(`{
		"id": "task_abc123",
		"object": "video",
		"status": "processing",
		"progress": 50,
		"created_at": 1783865585
	}`)

	adaptor := &TaskAdaptor{}
	result, err := adaptor.ParseTaskResult(respBody)

	assert.NoError(t, err)
	assert.Equal(t, model.TaskStatusInProgress, result.Status)
	assert.Equal(t, "50%", result.Progress)
}
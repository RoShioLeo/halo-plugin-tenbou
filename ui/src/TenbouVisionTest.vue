<script setup lang="ts">
import { ref } from 'vue';
import { VButton } from '@halo-dev/components';

const busy = ref(false), failed = ref(false), message = ref('');
async function test() {
  if (busy.value) return;
  busy.value = true;
  failed.value = false;
  message.value = '';
  try {
    const root = '/tools/tenbou/api/';
    const csrf = await fetch(root + 'csrf', {cache:'no-store'}).then(r => r.json());
    const headers = {'X-Tenbou':'test'};
    if (csrf.token) headers[csrf.headerName] = csrf.token;
    const response = await fetch(root + 'ai/test', {method:'POST', headers});
    const result = await response.json();
    failed.value = !response.ok;
    message.value = response.ok ? result.message : result.error || '测试失败，请检查配置';
  } catch {
    failed.value = true;
    message.value = '无法完成测试，请检查登录状态或网络';
  } finally { busy.value = false; }
}
</script>
<template>
  <div class="mb-4">
    <VButton type="default" :disabled="busy" :loading="busy" @click.prevent="test">测试手牌识别</VButton>
    <p class="mt-2 text-sm text-gray-500">先保存设置。测试会用一张样图调用模型，可能产生费用。</p>
    <p v-if="message" role="status" class="mt-2 text-sm" :class="failed?'text-red-600':'text-green-700'">{{message}}</p>
  </div>
</template>


<?php

if (!function_exists('uuid')) {
    function uuid() {
        $d = random_bytes(16);
        $d[6] = chr(ord($d[6]) & 0x0f | 0x40);
        $d[8] = chr(ord($d[8]) & 0x3f | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($d), 4));
    }
}

if (!function_exists('upload_image')) {
    
    function upload_image($dir, $web, $field = 'image', $maxMo = 2) {
        if (empty($_FILES[$field]) || $_FILES[$field]['error'] === UPLOAD_ERR_NO_FILE) return null;

        $file = $_FILES[$field];
        if ($file['error'] !== UPLOAD_ERR_OK) throw new Exception("Échec d'envoi de l'image");

        $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $mime  = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);

        if (!isset($types[$mime]))               throw new Exception('Image invalide (jpg, png ou webp)');
        if ($file['size'] > $maxMo * 1024 * 1024) throw new Exception("Image trop lourde ($maxMo Mo max)");
        if (!is_dir($dir) && !mkdir($dir, 0755, true)) throw new Exception('Dossier des images inaccessible');

        $filename = bin2hex(random_bytes(12)) . '.' . $types[$mime];
        if (!move_uploaded_file($file['tmp_name'], $dir . $filename)) throw new Exception("Échec d'enregistrement de l'image");

        return $web . $filename;
    }
}

if (!function_exists('delete_image')) {
    function delete_image($url, $dir, $web) {
        if (!$url || strpos($url, $web) !== 0) return;
        $path = $dir . basename($url);
        if (is_file($path)) @unlink($path);
    }
}